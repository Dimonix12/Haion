-- Teste de comportamento do banco da etapa 1. Roda dentro de uma transação e desfaz tudo no fim.
-- Uso: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f packages/db/tests/fluxo_etapa1.sql
begin;

do $$
declare
  v_user uuid := gen_random_uuid();
  v_area uuid;
  v_node uuid;
  v_client uuid;
  v_prod uuid;
  v_cycle uuid;
  v_slot uuid;
  v_slot2 uuid;
  v_piece uuid;
  v_n int;
  v_txt text;
  v_sweep jsonb;
begin
  insert into auth.users (id, email) values (v_user, 'teste-fluxo@haion.invalid');
  insert into public.app_owners (user_id) values (v_user);
  perform set_config('request.jwt.claim.sub', v_user::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);

  -- nicho: cria especialidade nova sob profissão existente, sem duplicar
  select id into v_area from public.niche_nodes where level = 'area' and name = 'Direito';
  v_node := public.ensure_niche_path(v_area, 'advogado', 'Trabalhista');
  assert v_node = public.ensure_niche_path(v_area, 'Advogado', 'trabalhista'), 'nó duplicado';
  assert (select level from public.niche_nodes where id = v_node) = 'specialty';
  assert public.ensure_niche_path(v_area, 'Advogado', 'geral') =
         (select parent_id from public.niche_nodes where id = v_node), 'geral deve ser a profissão';

  insert into public.clients (name, display_name, niche_node_id, profession, specialty)
  values ('Cliente Teste', 'Dra. Teste', v_node, 'Advogado', 'Trabalhista') returning id into v_client;
  insert into public.client_profiles (client_id, brand_colors) values (v_client, array['#112233']);

  -- cor inválida é recusada
  begin
    update public.client_profiles set brand_colors = array['azul'] where client_id = v_client;
    raise exception 'cor inválida passou';
  exception when check_violation then null;
  end;

  -- Duo não ativa antes do clone
  insert into public.client_products (client_id, product) values (v_client, 'duo') returning id into v_prod;
  begin
    update public.client_products set status = 'active' where id = v_prod;
    raise exception 'Duo ativou sem clone';
  exception when raise_exception then
    get stacked diagnostics v_txt = message_text;
    assert v_txt like 'O Duo só fica ativo%', v_txt;
  end;

  -- @ é normalizado
  insert into public.client_channels (client_id, platform, handle) values (v_client, 'instagram', '@Dra.Teste');
  assert (select handle from public.client_channels where client_id = v_client) = 'dra.teste';

  insert into public.cadence_rules (client_product_id, pieces_per_week) values (v_prod, 2);
  assert (select client_id from public.cadence_rules where client_product_id = v_prod) = v_client;

  insert into public.weekly_cycles (client_product_id, week_start, topic_due_at, scripts_due_at, delivery_at, pieces_planned)
  values (v_prod, '2026-12-14', '2026-12-07 15:00Z', '2026-12-10 12:00Z', '2026-12-14 15:00Z', 2)
  returning id into v_cycle;

  insert into public.content_slots (client_product_id, cycle_id, kind, position, week_start, publish_on, topic_due_at, scripts_due_at, delivery_at)
  values (v_prod, v_cycle, 'cadence', 1, '2026-12-14', '2026-12-15', '2026-12-07 15:00Z', '2026-12-10 12:00Z', '2026-12-14 15:00Z')
  returning id into v_slot;
  insert into public.content_slots (client_product_id, cycle_id, kind, position, week_start, publish_on, topic_due_at, scripts_due_at, delivery_at)
  values (v_prod, v_cycle, 'cadence', 2, '2026-12-14', '2026-12-17', '2026-12-07 15:00Z', '2026-12-10 12:00Z', '2026-12-14 15:00Z')
  returning id into v_slot2;

  -- vaga nasce com peça planejada
  select id into v_piece from public.content_pieces where slot_id = v_slot;
  assert v_piece is not null, 'peça não criada';
  assert (select state from public.content_pieces where id = v_piece) = 'planned';

  -- mesma posição não duplica
  begin
    insert into public.content_slots (client_product_id, cycle_id, kind, position, week_start, publish_on, topic_due_at, scripts_due_at, delivery_at)
    values (v_prod, v_cycle, 'cadence', 1, '2026-12-14', '2026-12-15', '2026-12-07 15:00Z', '2026-12-10 12:00Z', '2026-12-14 15:00Z');
    raise exception 'vaga duplicada';
  exception when unique_violation then null;
  end;

  -- transições
  update public.content_pieces set state = 'topic_ready', topic_title = 'Horas extras' where id = v_piece;
  update public.content_pieces set state = 'script_generating' where id = v_piece;
  update public.content_pieces set state = 'awaiting_script_approval' where id = v_piece;
  begin
    update public.content_pieces set state = 'production_queued' where id = v_piece;
    raise exception 'pulou a aprovação do roteiro';
  exception when raise_exception then
    get stacked diagnostics v_txt = message_text;
    assert v_txt like 'Transição de peça não permitida%', v_txt;
  end;
  assert (select count(*) from public.piece_events where piece_id = v_piece) = 4, 'histórico incompleto';

  -- varredura: roteiro esperando com prazo vencido e vaga pendente
  v_sweep := public.run_deadline_sweep('2026-12-14 16:00Z');
  assert (v_sweep ->> 'script_deadline_passed')::int = 1, v_sweep::text;
  assert (v_sweep ->> 'piece_pending')::int = 2, v_sweep::text;
  v_sweep := public.run_deadline_sweep('2026-12-14 16:00Z');
  assert (select count(*) from public.alerts where status = 'open') = 3, 'alerta duplicado';
  assert (select is_pending from public.slot_board where slot_id = v_slot2) is not null;

  -- cancelar só vaga não começada
  select count(*) into v_n from public.cancel_unstarted_slots(array[v_slot, v_slot2]);
  assert v_n = 1, 'deveria cancelar só a vaga não começada';
  assert (select status from public.content_slots where id = v_slot) = 'active';
  assert (select state from public.content_pieces where slot_id = v_slot2) = 'cancelled';
  v_sweep := public.run_deadline_sweep('2026-12-14 16:05Z');
  assert (v_sweep ->> 'resolved')::int = 1, v_sweep::text;

  -- peça manual ocupa a vaga
  v_piece := public.occupy_slot_with_manual(v_slot, 'Vídeo gravado pelo cliente');
  assert (select origin from public.content_pieces where id = v_piece) = 'manual';
  assert (select count(*) from public.content_pieces where slot_id = v_slot and state <> 'cancelled') = 1;

  -- pausa e volta
  update public.clients set status = 'paused' where id = v_client;
  assert (select state from public.content_pieces where id = v_piece) = 'paused';
  update public.clients set status = 'active' where id = v_client;
  assert (select state from public.content_pieces where id = v_piece) = 'topic_ready';

  -- cancelar o cliente cancela a fila
  update public.clients set status = 'cancelled' where id = v_client;
  assert (select state from public.content_pieces where id = v_piece) = 'cancelled';
  assert (select status from public.content_slots where id = v_slot) = 'cancelled';
  begin
    update public.clients set status = 'active' where id = v_client;
    raise exception 'cliente cancelado voltou';
  exception when raise_exception then null;
  end;

  -- auditoria registra quem fez
  assert (select count(*) from public.audit_events where client_id = v_client and actor_id = v_user) > 10;
  assert exists (select 1 from public.audit_events where entity = 'clients' and action = 'update'
                  and changes ? 'status' and client_id = v_client);
  perform public.log_event('view', 'clients', v_client::text, v_client, '{"tela": "teste"}');

  raise notice 'fluxo da etapa 1: ok';
end;
$$;

-- RLS: um usuário logado que não é o dono não vê nem grava nada.
select set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
set local role authenticated;
do $$
begin
  assert (select count(*) from public.clients) = 0, 'não-dono vê clientes';
  assert (select count(*) from public.audit_events) = 0, 'não-dono vê auditoria';
  assert (select count(*) from public.slot_board) = 0, 'não-dono vê vagas';
  begin
    insert into public.clients (name, display_name) values ('x', 'x');
    raise exception 'não-dono gravou cliente';
  exception when insufficient_privilege then null;
  end;
  raise notice 'RLS: ok';
end;
$$;
reset role;

rollback;

-- Teste da pauta (etapa 2a). Roda dentro de uma transação e desfaz tudo no fim.
-- Uso: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f packages/db/tests/fluxo_etapa2a.sql
begin;

do $$
declare
  v_user uuid := gen_random_uuid();
  v_area uuid;
  v_prof uuid;
  v_node uuid;
  v_client uuid;
  v_client2 uuid;
  v_prod uuid;
  v_cycle uuid;
  v_s1 uuid; v_s2 uuid; v_s3 uuid;
  v_p1 uuid; v_p2 uuid; v_p3 uuid;
  v_t1 uuid; v_t2 uuid; v_t3 uuid; v_res uuid; v_copy uuid;
  v_mat uuid;
  v_r jsonb;
  v_txt text;
begin
  insert into auth.users (id, email) values (v_user, 'teste-pauta@haion.invalid');
  insert into public.app_owners (user_id) values (v_user);
  perform set_config('request.jwt.claim.sub', v_user::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);

  select id into v_area from public.niche_nodes where level = 'area' and name = 'Direito';
  v_node := public.ensure_niche_path(v_area, 'Advogado', 'Trabalhista');
  select parent_id into v_prof from public.niche_nodes where id = v_node;

  insert into public.clients (name, display_name, niche_node_id, profession, specialty, status)
  values ('Cliente Pauta', 'Dra. Pauta', v_node, 'Advogado', 'Trabalhista', 'active') returning id into v_client;
  insert into public.clients (name, display_name, niche_node_id, profession, specialty)
  values ('Outro', 'Outro', v_node, 'Advogado', 'Trabalhista') returning id into v_client2;
  insert into public.client_products (client_id, product, editorial_networks)
  values (v_client, 'editorial', array['instagram']::public.channel_platform[]) returning id into v_prod;

  insert into public.weekly_cycles (client_product_id, week_start, topic_due_at, scripts_due_at, delivery_at, pieces_planned)
  values (v_prod, '2026-12-21', '2026-12-14 15:00Z', '2026-12-17 12:00Z', '2026-12-21 15:00Z', 3) returning id into v_cycle;
  insert into public.content_slots (client_product_id, cycle_id, kind, position, week_start, publish_on, topic_due_at, scripts_due_at, delivery_at)
  values (v_prod, v_cycle, 'cadence', 1, '2026-12-21', '2026-12-22', '2026-12-14 15:00Z', '2026-12-17 12:00Z', '2026-12-21 15:00Z')
  returning id into v_s1;
  insert into public.content_slots (client_product_id, cycle_id, kind, position, week_start, publish_on, topic_due_at, scripts_due_at, delivery_at)
  values (v_prod, v_cycle, 'cadence', 2, '2026-12-21', '2026-12-23', '2026-12-14 15:00Z', '2026-12-17 12:00Z', '2026-12-21 15:00Z')
  returning id into v_s2;
  insert into public.content_slots (client_product_id, cycle_id, kind, position, week_start, publish_on, topic_due_at, scripts_due_at, delivery_at)
  values (v_prod, v_cycle, 'cadence', 3, '2026-12-21', '2026-12-24', '2026-12-14 15:00Z', '2026-12-17 12:00Z', '2026-12-21 15:00Z')
  returning id into v_s3;
  select id into v_p1 from public.content_pieces where slot_id = v_s1;
  select id into v_p2 from public.content_pieces where slot_id = v_s2;
  select id into v_p3 from public.content_pieces where slot_id = v_s3;

  -- material do cliente: texto obrigatório (menos áudio, que espera a transcrição)
  begin
    insert into public.client_materials (client_id, kind, body) values (v_client, 'text', '  ');
    raise exception 'material vazio passou';
  exception when check_violation then null;
  end;
  insert into public.client_materials (client_id, kind, status) values (v_client, 'audio', 'awaiting_transcription');
  insert into public.client_materials (client_id, kind, body) values (v_client, 'transcript', 'Falei sobre férias e aviso prévio')
  returning id into v_mat;

  -- fila do cliente: entra no fim, na ordem
  insert into public.topic_bank (client_id, origin, title) values (v_client, 'owner', 'Férias vencidas') returning id into v_t1;
  insert into public.topic_bank (client_id, origin, title, material_id) values (v_client, 'client_material', 'Aviso prévio', v_mat) returning id into v_t2;
  insert into public.topic_bank (client_id, origin, title, product) values (v_client, 'client_request', 'Horas extras', 'duo') returning id into v_t3;
  assert (select queue_position from public.topic_bank where id = v_t2) > (select queue_position from public.topic_bank where id = v_t1);

  -- reserva: só nó com escopo; precisa aprovar antes de usar
  begin
    insert into public.topic_bank (origin, title) values ('owner', 'Sem cliente');
    raise exception 'tema solto passou';
  exception when check_violation then null;
  end;
  insert into public.topic_bank (niche_node_id, origin, status, title) values (v_prof, 'niche_reserve', 'pending_approval', 'Rescisão indireta')
  returning id into v_res;
  begin
    perform public.assign_topic(v_p1, v_res);
    raise exception 'reserva não aprovada usada';
  exception when raise_exception then
    get stacked diagnostics v_txt = message_text;
    assert v_txt like 'Tema da reserva ainda não%', v_txt;
  end;

  -- usar na vaga: peça vai para tema escolhido, tema fica reservado
  perform public.assign_topic(v_p1, v_t1);
  assert (select state from public.content_pieces where id = v_p1) = 'topic_ready';
  assert (select topic_title from public.content_pieces where id = v_p1) = 'Férias vencidas';
  assert (select status from public.topic_bank where id = v_t1) = 'reserved';

  -- o mesmo tema (com outra grafia) não vai para outra vaga
  insert into public.topic_bank (client_id, origin, title) values (v_client, 'owner', 'ferias  VENCIDAS!') returning id into v_copy;
  begin
    perform public.assign_topic(v_p2, v_copy);
    raise exception 'tema repetido passou';
  exception when raise_exception then
    get stacked diagnostics v_txt = message_text;
    assert v_txt like 'Este tema já está reservado%', v_txt;
  end;

  -- tema do outro produto é recusado; tema de outro cliente também
  begin
    perform public.assign_topic(v_p2, v_t3);
    raise exception 'tema do Duo foi para o Editorial';
  exception when raise_exception then null;
  end;
  insert into public.topic_bank (client_id, origin, title) values (v_client2, 'owner', 'De outro') returning id into v_copy;
  begin
    perform public.assign_topic(v_p2, v_copy);
    raise exception 'tema de outro cliente';
  exception when raise_exception then null;
  end;

  -- trocar o tema: o anterior volta ao topo da fila
  perform public.assign_topic(v_p1, v_t2);
  assert (select status from public.topic_bank where id = v_t1) = 'available';
  assert (select queue_position from public.topic_bank where id = v_t1) <
         (select min(queue_position) from public.topic_bank where client_id = v_client and status = 'available' and id <> v_t1);

  -- tirar o tema: volta para planejada
  perform public.release_piece_topic(v_p1);
  assert (select state from public.content_pieces where id = v_p1) = 'planned';
  assert (select status from public.topic_bank where id = v_t2) = 'available';

  -- reordenar
  perform public.reorder_topics(v_client, array[v_t2, v_t1]);
  assert (select queue_position from public.topic_bank where id = v_t2) = 1;

  -- pauta automática no prazo do tema: fila primeiro (t2, t1), depois a reserva aprovada
  update public.topic_bank set status = 'available' where id = v_res;
  update public.topic_bank set status = 'discarded', discarded_reason = 'teste' where client_id = v_client and title_key = 'ferias vencidas' and id <> v_t1;
  v_r := public.run_topic_autofill('2026-12-14 16:00Z');
  assert (v_r ->> 'from_queue')::int = 2, v_r::text;
  assert (v_r ->> 'from_reserve')::int = 1, v_r::text;
  assert (select topic_id from public.content_pieces where id = v_p1) = v_t2;
  assert (select topic_id from public.content_pieces where id = v_p2) = v_t1;
  assert (select t.source_topic_id from public.content_pieces p join public.topic_bank t on t.id = p.topic_id where p.id = v_p3) = v_res;
  assert (select status from public.topic_bank where id = v_res) = 'available', 'a reserva continua disponível';
  assert exists (select 1 from public.alerts where kind = 'topic_from_reserve' and status = 'open');

  -- roteiro aprovado: tema usado sai do banco; cancelada: tema reservado volta
  update public.content_pieces set state = 'script_generating' where id = v_p1;
  update public.content_pieces set state = 'awaiting_script_approval' where id = v_p1;
  update public.content_pieces set state = 'script_approved' where id = v_p1;
  assert (select status from public.topic_bank where id = v_t2) = 'used';
  update public.content_pieces set state = 'cancelled' where id = v_p2;
  assert (select status from public.topic_bank where id = v_t1) = 'available';

  -- usado há menos de 4 semanas: bloqueado, mesmo com outra grafia
  insert into public.topic_bank (client_id, origin, title) values (v_client, 'owner', 'AVISO prévio') returning id into v_copy;
  begin
    perform public.assign_topic(v_p3, v_copy);
    raise exception 'tema usado voltou cedo';
  exception when raise_exception then
    get stacked diagnostics v_txt = message_text;
    assert v_txt like 'O cliente usou este tema%', v_txt;
  end;

  -- sem tema e sem reserva: alerta; ao escolher o tema, o alerta fecha
  perform public.release_piece_topic(v_p3);
  update public.topic_bank set status = 'discarded' where client_id = v_client and status = 'available';
  update public.topic_bank set status = 'discarded' where id = v_res;
  v_r := public.run_topic_autofill('2026-12-14 16:00Z');
  assert (v_r ->> 'missing')::int = 1, v_r::text;
  insert into public.topic_bank (client_id, origin, title) values (v_client, 'owner', 'Justa causa') returning id into v_copy;
  perform public.assign_topic(v_p3, v_copy);
  v_r := public.run_topic_autofill('2026-12-14 16:05Z');
  assert not exists (select 1 from public.alerts where kind = 'topic_missing' and status = 'open'), 'alerta não fechou';

  -- aviso antes do prazo: semana seguinte sem tema e banco vazio
  insert into public.weekly_cycles (client_product_id, week_start, topic_due_at, scripts_due_at, delivery_at, pieces_planned)
  values (v_prod, '2026-12-28', '2026-12-21 15:00Z', '2026-12-24 12:00Z', '2026-12-28 15:00Z', 1) returning id into v_cycle;
  insert into public.content_slots (client_product_id, cycle_id, kind, position, week_start, publish_on, topic_due_at, scripts_due_at, delivery_at)
  values (v_prod, v_cycle, 'cadence', 1, '2026-12-28', '2026-12-29', '2026-12-21 15:00Z', '2026-12-24 12:00Z', '2026-12-28 15:00Z');
  v_r := public.run_topic_autofill('2026-12-20 16:00Z');
  assert (v_r ->> 'shortage')::int = 1, v_r::text;

  -- fonte da vaga: herda o cliente e aceita só http(s)
  insert into public.piece_sources (piece_id, url, title) values (v_p3, 'https://www.planalto.gov.br/ccivil_03/decreto-lei/del5452.htm', 'CLT');
  assert (select client_id from public.piece_sources where piece_id = v_p3) = v_client;
  begin
    insert into public.piece_sources (piece_id, url) values (v_p3, 'javascript:alert(1)');
    raise exception 'link inválido passou';
  exception when check_violation then null;
  end;

  -- quadro mostra o tema
  assert (select topic_id from public.slot_board where slot_id = v_s3) = v_copy;

  -- auditoria grava a pauta
  assert exists (select 1 from public.audit_events where entity = 'topic_bank');
  raise notice 'pauta (etapa 2a): ok';
end;
$$;

rollback;

import { semanaAtual } from "@haion/agenda";
import { CLIENT_STATUS_LABEL, PRODUCT_LABEL, PRODUCT_STATUS_LABEL, SLOT_KIND_LABEL, WEEKDAY_SHORT, type Row, type ViewRow } from "@haion/db";
import { ChevronLeft, ChevronRight, Lock, LockOpen } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CamposBasicos,
  CamposCadencia,
  CamposEditorial,
  CamposFicha,
  CamposNicho,
  CamposRedes,
  DiasDaSemana,
  Secao,
} from "@/components/formularios";
import { EscolherTema, MaterialDoCliente, TemasEngatilhados, tamanhoDaReserva, temasDaFila, type Tema, type VagaSemTema } from "@/components/pauta";
import { tirarTemaAction } from "../../pauta/actions";
import { Aviso, Botao, Cartao, Etiqueta, Rotulo, Titulo, Vazio, type Tom } from "@/components/ui";
import { dbDoDono } from "@/lib/acesso";
import { dataHora, dia, diaLongo, paraInputLocal, rotuloDoEstado, segundaDe, somarSemanas, tomDoEstado } from "@/lib/formato";
import {
  adicionarProduto,
  criarAvulsaAction,
  editarSemanaAction,
  mudarStatusCliente,
  ocuparManualAction,
  pularAction,
  remarcarAction,
  salvarCadastro,
  salvarProduto,
  travarSemanaAction,
} from "../actions";
import { areaDoNo, dadosDeNicho, padroesDeCadencia } from "../dados";

const TOM_STATUS: Record<string, Tom> = { onboarding: "esperando", active: "ok", paused: "neutro", cancelled: "erro" };

type Busca = { aba?: string; semana?: string; ok?: string; erro?: string };

/** Sem semana pedida: a semana da próxima entrega (ou a semana de hoje, se não houver ciclo pela frente). */
async function semanaEmFoco(db: Awaited<ReturnType<typeof dbDoDono>>, clienteId: string, fuso: string) {
  const { data } = await db
    .from("weekly_cycles")
    .select("week_start")
    .eq("client_id", clienteId)
    .gte("delivery_at", new Date().toISOString())
    .order("delivery_at")
    .limit(1)
    .maybeSingle();
  return data?.week_start ?? semanaAtual(fuso);
}

export default async function Cliente({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Busca> }) {
  const { id } = await params;
  const sp = await searchParams;
  const db = await dbDoDono();

  const { data: c } = await db
    .from("clients")
    .select("*, client_profiles(*), client_products(*, cadence_rules(*)), client_channels(*)")
    .eq("id", id)
    .maybeSingle();
  if (!c) notFound();
  await db.rpc("log_event", { p_action: "view", p_entity: "clients", p_entity_id: id, p_client_id: id });

  const produtos = [...c.client_products].sort((a, b) => a.product.localeCompare(b.product));
  const abas = [
    ...produtos.map((p) => ({ chave: p.product, rotulo: PRODUCT_LABEL[p.product] })),
    { chave: "resultados", rotulo: "Resultados" },
    { chave: "cadastro", rotulo: "Cadastro" },
  ];
  const aba = abas.some((a) => a.chave === sp.aba) ? sp.aba! : abas[0]!.chave;
  const semana =
    sp.semana && /^\d{4}-\d{2}-\d{2}$/.test(sp.semana) ? segundaDe(sp.semana) : await semanaEmFoco(db, id, c.timezone);
  const base = `/clientes/${id}`;
  const aqui = `${base}?aba=${aba}&semana=${semana}`;
  const ficha = Array.isArray(c.client_profiles) ? c.client_profiles[0] : c.client_profiles;

  return (
    <>
      <Link href="/clientes" className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-apoio hover:text-texto">
        <ChevronLeft size={14} /> Clientes
      </Link>
      <Titulo
        sub={
          <>
            {c.profession ?? "Sem profissão"}
            {c.specialty !== "geral" ? ` · ${c.specialty}` : ""} · fuso {c.timezone}
          </>
        }
        acoes={<Etiqueta tom={TOM_STATUS[c.status]}>{CLIENT_STATUS_LABEL[c.status]}</Etiqueta>}
      >
        {c.display_name}
      </Titulo>
      <Aviso ok={sp.ok} erro={sp.erro} />

      <nav className="mb-6 flex gap-1 border-b border-linha">
        {abas.map((a) => (
          <Link
            key={a.chave}
            href={`${base}?aba=${a.chave}&semana=${semana}`}
            className={`-mb-px border-b-2 px-4 py-2 font-titulo text-sm font-semibold ${
              a.chave === aba ? "border-ciano text-texto" : "border-transparent text-apoio hover:text-texto"
            }`}
          >
            {a.rotulo}
          </Link>
        ))}
      </nav>

      {aba === "cadastro" ? (
        <AbaCadastro cliente={c} ficha={ficha ?? null} produtos={produtos} />
      ) : aba === "resultados" ? (
        <Vazio>Resultados das peças publicadas (links, data lida e números) entram na etapa 5.</Vazio>
      ) : (
        <AbaProduto
          clienteId={id}
          tz={c.timezone}
          clienteStatus={c.status}
          nodeId={c.niche_node_id}
          produto={produtos.find((p) => p.product === aba)!}
          semana={semana}
          aqui={aqui}
          base={base}
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------------------------

type ProdutoComRegra = Row<"client_products"> & { cadence_rules: Row<"cadence_rules"> | Row<"cadence_rules">[] | null };
type ClienteCompleto = Row<"clients"> & { client_channels: Row<"client_channels">[] };

async function AbaProduto({
  clienteId,
  tz,
  clienteStatus,
  nodeId,
  produto,
  semana,
  aqui,
  base,
}: {
  clienteId: string;
  tz: string;
  clienteStatus: string;
  nodeId: string | null;
  produto: ProdutoComRegra;
  semana: string;
  aqui: string;
  base: string;
}) {
  const db = await dbDoDono();
  const regra = Array.isArray(produto.cadence_rules) ? produto.cadence_rules[0] : produto.cadence_rules;
  const [{ data: ciclo }, { data: vagas }, temas, reserva, { data: abertas }] = await Promise.all([
    db.from("weekly_cycles").select("*").eq("client_product_id", produto.id).eq("week_start", semana).maybeSingle(),
    db
      .from("slot_board")
      .select("*")
      .eq("client_product_id", produto.id)
      .eq("week_start", semana)
      .neq("slot_status", "cancelled")
      .order("publish_on")
      .order("position"),
    temasDaFila(db, clienteId, produto.product),
    tamanhoDaReserva(db, nodeId),
    // Vagas sem tema das próximas semanas, para "Usar na vaga".
    db
      .from("slot_board")
      .select("piece_id, publish_on, delivery_at")
      .eq("client_product_id", produto.id)
      .is("topic_id", null)
      .eq("slot_status", "active")
      .in("state", ["planned", "needs_owner"])
      .gte("delivery_at", new Date().toISOString())
      .order("delivery_at")
      .limit(12),
  ]);
  const vagasSemTema: VagaSemTema[] = (abertas ?? [])
    .filter((v) => v.piece_id)
    .map((v) => ({ pieceId: v.piece_id!, rotulo: `Publica ${dia(v.publish_on)} · entrega ${dataHora(v.delivery_at, tz)}` }));
  const unidade = produto.product === "duo" ? "Vídeo" : "Peça";
  const navegar = (n: number) => `${base}?aba=${produto.product}&semana=${somarSemanas(semana, n)}`;

  return (
    <div className="grid grid-cols-1 gap-6 2xl:grid-cols-[1fr_320px]">
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Link className="rounded-full border border-linha bg-branco p-2 hover:border-slate" href={navegar(-1)} aria-label="Semana anterior">
              <ChevronLeft size={16} />
            </Link>
            <h2 className="font-titulo text-lg font-bold">Semana de {diaLongo(semana)}</h2>
            <Link className="rounded-full border border-linha bg-branco p-2 hover:border-slate" href={navegar(1)} aria-label="Próxima semana">
              <ChevronRight size={16} />
            </Link>
            <Link className="ml-2 text-xs text-apoio underline" href={`${base}?aba=${produto.product}`}>
              próxima entrega
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <Etiqueta tom={produto.status === "active" ? "ok" : produto.status === "paused" ? "neutro" : "esperando"}>
              {PRODUCT_LABEL[produto.product]}: {PRODUCT_STATUS_LABEL[produto.status]}
            </Etiqueta>
            {ciclo?.is_locked ? (
              <Etiqueta tom="destaque">
                <Lock size={11} /> travada{ciclo.is_custom ? " (editada)" : ""}
              </Etiqueta>
            ) : null}
          </div>
        </div>

        {ciclo ? (
          <Cartao className="flex flex-wrap items-center gap-x-8 gap-y-2 text-sm">
            <span>
              <span className="text-apoio">Tema até </span>
              <strong className="font-titulo">{dataHora(ciclo.topic_due_at, tz)}</strong>
            </span>
            <span>
              <span className="text-apoio">Roteiros prontos </span>
              <strong className="font-titulo">{dataHora(ciclo.scripts_due_at, tz)}</strong>
            </span>
            <span>
              <span className="text-apoio">{produto.product === "duo" ? "Vídeos prontos até " : "Peças prontas até "}</span>
              <strong className="font-titulo">{dataHora(ciclo.delivery_at, tz)}</strong>
            </span>
            <span className="text-apoio">
              {ciclo.pieces_planned} por semana · {ciclo.publish_weekdays.map((d) => WEEKDAY_SHORT[d]).join(", ") || "dias padrão"}
            </span>
          </Cartao>
        ) : (
          <Vazio>
            Sem semana de cadência aqui.{" "}
            {clienteStatus === "paused" || clienteStatus === "cancelled"
              ? "O cliente não está ativo, então a cadência não cria vagas."
              : "A cadência mantém as próximas semanas criadas; semanas passadas ou além do horizonte não aparecem."}
          </Vazio>
        )}

        {vagas && vagas.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
            {vagas.map((v) => (
              <CartaoVaga key={v.slot_id} v={v} tz={tz} aqui={aqui} temas={temas} />
            ))}
          </div>
        ) : ciclo ? (
          <Vazio>Nenhuma vaga nesta semana.</Vazio>
        ) : null}

        {ciclo && Date.parse(ciclo.delivery_at) > Date.now() ? (
          <div className="flex flex-wrap gap-3">
            <details className="rounded-cartao border border-linha bg-branco p-4">
              <summary className="cursor-pointer font-titulo text-sm font-semibold">Editar só esta semana</summary>
              <form action={editarSemanaAction.bind(null, aqui, ciclo.id)} className="mt-4 flex flex-col gap-3">
                <Rotulo texto="Peças nesta semana">
                  <input className="campo w-28" type="number" name="qtd" min={0} max={14} defaultValue={ciclo.pieces_planned} />
                </Rotulo>
                <DiasDaSemana nome="dias" marcados={ciclo.publish_weekdays} />
                <p className="text-xs text-apoio">A semana fica travada: mudanças da cadência não mexem mais nela. Peça começada nunca é apagada.</p>
                <Botao variante="contorno" type="submit">
                  Salvar semana
                </Botao>
              </form>
            </details>
            <form action={travarSemanaAction.bind(null, aqui, ciclo.id, !ciclo.is_locked)}>
              <Botao variante="contorno" type="submit">
                {ciclo.is_locked ? <LockOpen size={16} /> : <Lock size={16} />}
                {ciclo.is_locked ? "Destravar semana" : "Travar semana"}
              </Botao>
            </form>
          </div>
        ) : null}

        <details className="rounded-cartao border border-linha bg-branco p-5">
          <summary className="cursor-pointer font-titulo text-sm font-semibold">+ {unidade} extra ou peça manual</summary>
          <form action={criarAvulsaAction.bind(null, aqui, produto.id)} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <Rotulo texto="Tipo">
              <select className="campo" name="tipo" defaultValue="extra">
                <option value="extra">Extra (pedida pelo cliente ou pelo Rubens; conta no custo e no plano)</option>
                <option value="manual">Manual (o Rubens faz do zero ou sobe pronto)</option>
              </select>
            </Rotulo>
            <Rotulo texto={`Entrega (fuso ${tz})`}>
              <input className="campo" type="datetime-local" name="entrega" required />
            </Rotulo>
            <Rotulo texto="Publicação prevista" ajuda="Vazio: o dia da entrega">
              <input className="campo" type="date" name="publicacao" />
            </Rotulo>
            <Rotulo texto="Tema (opcional)">
              <input className="campo" name="titulo" />
            </Rotulo>
            <Rotulo texto="Notas" className="md:col-span-2">
              <input className="campo" name="notas" />
            </Rotulo>
            <div>
              <Botao type="submit">Criar peça</Botao>
            </div>
          </form>
        </details>

        <details className="rounded-cartao border border-linha bg-branco p-5">
          <summary className="cursor-pointer font-titulo text-sm font-semibold">Cadência e ajustes do {PRODUCT_LABEL[produto.product]}</summary>
          <form action={salvarProduto.bind(null, clienteId, produto.id, produto.product)} className="mt-4 flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              <Rotulo texto="Status do produto" ajuda={produto.product === "duo" ? "O Duo só ativa depois do clone e do consentimento (etapa 4)" : undefined}>
                <select className="campo" name="status_produto" defaultValue={produto.status}>
                  <option value="onboarding">Em onboarding</option>
                  <option value="active">Ativo</option>
                  <option value="paused">Pausado</option>
                </select>
              </Rotulo>
              <Rotulo texto="Teto de custo no mês (R$)" ajuda="Usado a partir da etapa 3">
                <input className="campo" name="teto" inputMode="decimal" defaultValue={produto.monthly_cost_cap_brl ?? ""} />
              </Rotulo>
              <CamposCadencia
                produto={produto.product}
                regra={
                  regra ?? { pieces_per_week: 2, scripts_due_weekday: 4, scripts_due_time: "09:00", delivery_weekday: 1, delivery_time: "12:00" }
                }
                rodadas={{ roteiro: produto.script_adjust_rounds, final: produto.final_adjust_rounds }}
              />
              {produto.product === "editorial" ? (
                <CamposEditorial redes={produto.editorial_networks} direcao={produto.direction_summary} />
              ) : null}
            </div>
            <p className="text-xs text-apoio">
              A mudança vale só para semanas não travadas. Peça começada ou publicada nunca é apagada. Mudança a menos de 5 dias de uma entrega
              gera alerta.
            </p>
            <div>
              <Botao type="submit">Salvar cadência</Botao>
            </div>
          </form>
        </details>
      </div>

      <aside className="flex flex-col gap-4">
        <TemasEngatilhados clientId={clienteId} produto={produto.product} temas={temas} vagas={vagasSemTema} reserva={reserva} aqui={aqui} />
        <MaterialDoCliente db={db} clientId={clienteId} produto={produto.product} aqui={aqui} />
      </aside>
    </div>
  );
}

function CartaoVaga({ v, tz, aqui, temas }: { v: ViewRow<"slot_board">; tz: string; aqui: string; temas: Tema[] }) {
  const pulada = v.slot_status === "skipped";
  const podeMexer = !pulada && v.state !== "published" && v.state !== "completed";
  const temaMuda = !pulada && !!v.piece_id && ["planned", "topic_ready", "awaiting_script_approval", "needs_owner"].includes(v.state ?? "");
  return (
    <article className={`flex flex-col gap-3 rounded-cartao border border-linha bg-branco p-4 ${pulada ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-center gap-1.5">
        <Etiqueta tom={tomDoEstado(v.state)}>{pulada ? "Pulada" : rotuloDoEstado(v.state, v.substep)}</Etiqueta>
        {v.kind !== "cadence" ? <Etiqueta tom="destaque">{SLOT_KIND_LABEL[v.kind!]}</Etiqueta> : null}
        {v.origin === "manual" && v.kind === "cadence" ? <Etiqueta tom="destaque">Manual</Etiqueta> : null}
        {v.is_pending ? <Etiqueta tom="esperando">Pendente</Etiqueta> : null}
        {v.rescheduled_from ? <Etiqueta tom="neutro">Remarcada</Etiqueta> : null}
      </div>
      <div className="font-titulo text-sm font-semibold">
        {v.piece_id ? (
          <Link href={`/pecas/${v.piece_id}`} className="hover:underline">
            {v.topic_title ?? v.title ?? <span className="text-apoio">Sem tema ainda</span>}
          </Link>
        ) : (
          (v.topic_title ?? v.title ?? <span className="text-apoio">Sem tema ainda</span>)
        )}
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        <dt className="text-apoio">Publicação</dt>
        <dd>{dia(v.publish_on)}</dd>
        <dt className="text-apoio">Roteiros</dt>
        <dd>{dataHora(v.scripts_due_at, tz)}</dd>
        <dt className="text-apoio">Entrega</dt>
        <dd className="font-semibold">{dataHora(v.delivery_at, tz)}</dd>
      </dl>
      {podeMexer ? (
        <div className="flex flex-col gap-2 border-t border-linha pt-3 text-xs">
          {temaMuda ? (
            <details>
              <summary className="cursor-pointer font-semibold text-apoio">{v.topic_id ? "Trocar ou tirar o tema" : "Escolher tema"}</summary>
              <div className="mt-2 flex flex-col gap-2">
                <EscolherTema pieceId={v.piece_id!} temaAtual={v.topic_id} temas={temas} aqui={aqui} />
                {v.topic_id ? (
                  <form action={tirarTemaAction.bind(null, aqui, v.piece_id!)}>
                    <Botao variante="contorno" type="submit" className="w-full">
                      Tirar o tema (volta ao topo da fila)
                    </Botao>
                  </form>
                ) : null}
              </div>
            </details>
          ) : null}
          <details>
            <summary className="cursor-pointer font-semibold text-apoio">Remarcar</summary>
            <form action={remarcarAction.bind(null, aqui, v.slot_id!)} className="mt-2 flex flex-col gap-2">
              <input className="campo" type="datetime-local" name="entrega" required defaultValue={paraInputLocal(v.delivery_at!, tz)} />
              <input className="campo" type="date" name="publicacao" defaultValue={v.publish_on ?? ""} />
              <Botao variante="contorno" type="submit">
                Remarcar
              </Botao>
            </form>
          </details>
          <details>
            <summary className="cursor-pointer font-semibold text-apoio">Peça manual nesta vaga</summary>
            <form action={ocuparManualAction.bind(null, aqui, v.slot_id!)} className="mt-2 flex flex-col gap-2">
              <input className="campo" name="titulo" placeholder="Tema (opcional)" />
              <Botao variante="contorno" type="submit">
                Ocupar com peça manual
              </Botao>
            </form>
          </details>
          <details>
            <summary className="cursor-pointer font-semibold text-apoio">Pular</summary>
            <form action={pularAction.bind(null, aqui, v.slot_id!)} className="mt-2 flex flex-col gap-2">
              <input className="campo" name="motivo" placeholder="Motivo (opcional)" />
              <Botao variante="perigo" type="submit">
                Pular esta vaga
              </Botao>
            </form>
          </details>
        </div>
      ) : null}
    </article>
  );
}

// ---------------------------------------------------------------------------------

async function AbaCadastro({
  cliente,
  ficha,
  produtos,
}: {
  cliente: ClienteCompleto;
  ficha: Parameters<typeof CamposFicha>[0]["f"];
  produtos: { product: "duo" | "editorial" }[];
}) {
  const db = await dbDoDono();
  const [{ areas, profissoes }, areaAtual, padroes] = await Promise.all([
    dadosDeNicho(db),
    areaDoNo(db, cliente.niche_node_id),
    padroesDeCadencia(db),
  ]);
  const faltam = (["duo", "editorial"] as const).filter((p) => !produtos.some((x) => x.product === p));
  const transicoes: { status: string; rotulo: string }[] =
    cliente.status === "cancelled"
      ? []
      : [
          ...(cliente.status !== "active" ? [{ status: "active", rotulo: "Ativar cliente" }] : []),
          ...(cliente.status !== "paused" ? [{ status: "paused", rotulo: "Pausar" }] : []),
          ...(cliente.status === "paused" ? [{ status: "onboarding", rotulo: "Voltar para onboarding" }] : []),
        ];

  return (
    <div className="flex flex-col gap-6">
      <Cartao>
        <h3 className="font-titulo text-sm font-bold">Status do cliente</h3>
        <p className="mt-1 text-xs text-apoio">
          Pausado: para de criar vagas e nada novo começa. Cancelado: bloqueia na hora e cancela a fila (as exclusões nos fornecedores entram na
          etapa 3). Cancelado não volta.
        </p>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          {transicoes.map((t) => (
            <form key={t.status} action={mudarStatusCliente.bind(null, cliente.id)}>
              <input type="hidden" name="status" value={t.status} />
              <Botao variante="contorno" type="submit">
                {t.rotulo}
              </Botao>
            </form>
          ))}
          {cliente.status !== "cancelled" ? (
            <details className="rounded-2xl border border-erro/30 px-3 py-2">
              <summary className="cursor-pointer text-sm font-semibold text-erro">Cancelar cliente</summary>
              <form action={mudarStatusCliente.bind(null, cliente.id)} className="mt-2 flex items-end gap-2">
                <input type="hidden" name="status" value="cancelled" />
                <Rotulo texto="Digite CANCELAR">
                  <input className="campo" name="confirmar" autoComplete="off" />
                </Rotulo>
                <Botao variante="perigo" type="submit">
                  Cancelar
                </Botao>
              </form>
            </details>
          ) : null}
        </div>
      </Cartao>

      {faltam.length > 0 && cliente.status !== "cancelled" ? (
        <details className="rounded-cartao border border-linha bg-branco p-5">
          <summary className="cursor-pointer font-titulo text-sm font-semibold">Adicionar produto</summary>
          {faltam.map((p) => (
            <form key={p} action={adicionarProduto.bind(null, cliente.id)} className="mt-4 flex flex-col gap-4">
              <input type="hidden" name="produto" value={p} />
              <Secao titulo={PRODUCT_LABEL[p]}>
                <CamposCadencia produto={p} regra={padroes[p]} />
                {p === "editorial" ? <CamposEditorial redes={["instagram", "linkedin"]} direcao={null} /> : null}
              </Secao>
              <div>
                <Botao type="submit">Adicionar {PRODUCT_LABEL[p]}</Botao>
              </div>
            </form>
          ))}
        </details>
      ) : null}

      <form action={salvarCadastro.bind(null, cliente.id)} className="flex flex-col gap-5">
        <CamposBasicos c={cliente} />
        <CamposNicho areas={areas} profissoes={profissoes} c={cliente} areaAtual={areaAtual} />
        <CamposRedes redes={cliente.client_channels} />
        <CamposFicha f={ficha} />
        <div className="flex justify-end">
          <Botao type="submit">Salvar cadastro</Botao>
        </div>
      </form>
    </div>
  );
}

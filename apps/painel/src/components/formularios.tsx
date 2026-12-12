import type { Row } from "@haion/db";
import { WEEKDAY_LABEL, WEEKDAY_SHORT } from "@haion/db";
import { Rotulo } from "./ui";

const FUSOS = [
  "America/Sao_Paulo",
  "America/Manaus",
  "America/Cuiaba",
  "America/Porto_Velho",
  "America/Rio_Branco",
  "America/Noronha",
  "America/Belem",
  "America/Fortaleza",
  "America/Recife",
  "America/Bahia",
];

export function Secao({ titulo, children, sub }: { titulo: string; sub?: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-cartao border border-linha bg-branco p-5">
      <legend className="px-1 font-titulo text-sm font-bold">{titulo}</legend>
      {sub ? <p className="mb-4 text-xs text-apoio">{sub}</p> : null}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">{children}</div>
    </fieldset>
  );
}

const juntar = (v: string[] | null | undefined) => (v ?? []).join(", ");

export function CamposBasicos({ c }: { c?: Partial<Row<"clients">> }) {
  return (
    <Secao titulo="Dados básicos">
      <Rotulo texto="Nome">
        <input className="campo" name="nome" required defaultValue={c?.name ?? ""} />
      </Rotulo>
      <Rotulo texto="Nome de exibição">
        <input className="campo" name="nome_exibicao" required defaultValue={c?.display_name ?? ""} placeholder="Dra. Ana Souza" />
      </Rotulo>
      <Rotulo texto="WhatsApp">
        <input className="campo" name="whatsapp" defaultValue={c?.whatsapp ?? ""} inputMode="tel" />
      </Rotulo>
      <Rotulo texto="E-mail">
        <input className="campo" name="email" type="email" defaultValue={c?.email ?? ""} />
      </Rotulo>
      <Rotulo texto="Cidade">
        <input className="campo" name="cidade" defaultValue={c?.city ?? ""} />
      </Rotulo>
      <Rotulo texto="Estado (UF)">
        <input className="campo" name="estado" maxLength={2} defaultValue={c?.state ?? ""} placeholder="SP" />
      </Rotulo>
      <Rotulo texto="Plano">
        <input className="campo" name="plano" defaultValue={c?.plan ?? ""} />
      </Rotulo>
      <Rotulo texto="Início">
        <input className="campo" name="inicio" type="date" defaultValue={c?.start_date ?? ""} />
      </Rotulo>
      <Rotulo texto="Fim do contrato" ajuda="Opcional. Sem data, a cadência segue.">
        <input className="campo" name="fim_contrato" type="date" defaultValue={c?.contract_end_date ?? ""} />
      </Rotulo>
      <Rotulo texto="Fuso">
        <select className="campo" name="fuso" defaultValue={c?.timezone ?? "America/Sao_Paulo"}>
          {FUSOS.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </Rotulo>
    </Secao>
  );
}

export function CamposNicho({
  areas,
  profissoes,
  c,
  areaAtual,
}: {
  areas: { id: string; name: string }[];
  profissoes: string[];
  c?: Partial<Row<"clients">>;
  areaAtual?: string;
}) {
  return (
    <Secao titulo="Nicho" sub="Profissão ou especialidade nova cria o nó de nicho na hora (seção 8.1).">
      <Rotulo texto="Área">
        <select className="campo" name="area_id" required defaultValue={areaAtual ?? ""}>
          <option value="" disabled>
            Escolha
          </option>
          {areas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </Rotulo>
      <Rotulo texto="Profissão">
        <input className="campo" name="profissao" list="profissoes" required defaultValue={c?.profession ?? ""} />
        <datalist id="profissoes">
          {profissoes.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
      </Rotulo>
      <Rotulo texto="Especialidade" ajuda='Ou "geral"'>
        <input className="campo" name="especialidade" defaultValue={c?.specialty ?? "geral"} />
      </Rotulo>
    </Secao>
  );
}

export function CamposFicha({ f }: { f?: Partial<Row<"client_profiles">> | null }) {
  return (
    <Secao titulo="Ficha" sub="Listas: separe por vírgula ou uma por linha.">
      <Rotulo texto="Público principal" className="md:col-span-2">
        <input className="campo" name="publico" defaultValue={f?.audience ?? ""} />
      </Rotulo>
      <Rotulo texto="Conselho de classe">
        <input className="campo" name="conselho" list="conselhos" defaultValue={f?.council ?? ""} />
        <datalist id="conselhos">
          {["OAB", "CRM", "CRO", "CREA", "CRP", "CRN", "CREFITO"].map((x) => (
            <option key={x} value={x} />
          ))}
        </datalist>
      </Rotulo>
      <Rotulo texto="Regras do conselho" className="md:col-span-2 xl:col-span-3">
        <textarea className="campo min-h-20" name="regras_conselho" defaultValue={f?.council_rules ?? ""} />
      </Rotulo>
      <Rotulo texto="Palavras que usa">
        <textarea className="campo min-h-20" name="palavras_usa" defaultValue={juntar(f?.words_used)} />
      </Rotulo>
      <Rotulo texto="Palavras que não usa">
        <textarea className="campo min-h-20" name="palavras_evita" defaultValue={juntar(f?.words_avoided)} />
      </Rotulo>
      <Rotulo texto="Temas proibidos">
        <textarea className="campo min-h-20" name="temas_proibidos" defaultValue={juntar(f?.forbidden_topics)} />
      </Rotulo>
      <Rotulo texto="Como fala" className="md:col-span-2">
        <textarea className="campo min-h-20" name="como_fala" defaultValue={f?.voice_notes ?? ""} />
      </Rotulo>
      <Rotulo texto="Concorrentes que admira (opcional)">
        <textarea className="campo min-h-20" name="concorrentes" defaultValue={juntar(f?.admired_competitors)} />
      </Rotulo>
      <Rotulo texto="CTA padrão" className="md:col-span-2">
        <input className="campo" name="cta" defaultValue={f?.default_cta ?? ""} />
      </Rotulo>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="aceita_noticias" defaultChecked={f?.accepts_news ?? true} /> Aceita notícias na pauta
      </label>
      <Rotulo texto="Cores da marca" ajuda="Hexadecimal, ex.: #0A2540">
        <input className="campo" name="cores" defaultValue={juntar(f?.brand_colors)} />
      </Rotulo>
      <Rotulo texto="Fontes da marca">
        <input className="campo" name="fontes" defaultValue={juntar(f?.brand_fonts)} />
      </Rotulo>
      <div className="flex flex-col gap-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="tem_logo" defaultChecked={f?.has_logo ?? false} /> Tem logo (o arquivo sobe na etapa 2)
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="logo_no_video" defaultChecked={f?.logo_in_video ?? false} /> Logo no vídeo
        </label>
      </div>
    </Secao>
  );
}

export function CamposRedes({ redes }: { redes?: Row<"client_channels">[] }) {
  const de = (p: string) => redes?.find((r) => r.platform === p);
  return (
    <Secao titulo="Redes" sub="Só o @. A conexão da Meta é opcional: sem ela, os números vêm só do link do post.">
      <Rotulo texto="Instagram">
        <input className="campo" name="rede_instagram" placeholder="@perfil" defaultValue={de("instagram")?.handle ?? ""} />
      </Rotulo>
      <Rotulo texto="TikTok">
        <input className="campo" name="rede_tiktok" placeholder="@perfil" defaultValue={de("tiktok")?.handle ?? ""} />
      </Rotulo>
      <Rotulo texto="LinkedIn">
        <input className="campo" name="rede_linkedin" placeholder="perfil" defaultValue={de("linkedin")?.handle ?? ""} />
      </Rotulo>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="meta_conectada" defaultChecked={de("instagram")?.meta_connected ?? false} /> Instagram conectado
        à Meta Business
      </label>
    </Secao>
  );
}

export interface PadraoCadencia {
  pieces_per_week: number;
  scripts_due_weekday: number;
  scripts_due_time: string;
  delivery_weekday: number;
  delivery_time: string;
  publish_weekdays?: number[] | null;
}

function SelectDia({ nome, valor }: { nome: string; valor: number }) {
  return (
    <select className="campo" name={nome} defaultValue={String(valor)}>
      {[1, 2, 3, 4, 5, 6, 7].map((d) => (
        <option key={d} value={d}>
          {WEEKDAY_LABEL[d]}
        </option>
      ))}
    </select>
  );
}

export function DiasDaSemana({ nome, marcados }: { nome: string; marcados: number[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {[1, 2, 3, 4, 5, 6, 7].map((d) => (
        <label key={d} className="flex items-center gap-1 rounded-full border border-linha px-3 py-1 text-xs">
          <input type="checkbox" name={nome} value={d} defaultChecked={marcados.includes(d)} />
          {WEEKDAY_SHORT[d]}
        </label>
      ))}
    </div>
  );
}

/** Cadência de um produto: quantidade por semana, roteiros prontos e entrega. */
export function CamposCadencia({
  produto,
  regra,
  rodadas,
}: {
  produto: "duo" | "editorial";
  regra: PadraoCadencia;
  rodadas?: { roteiro: number; final: number };
}) {
  const entregaRotulo = produto === "duo" ? '"Vídeos prontos até"' : '"Peças prontas até"';
  const hhmm = (t: string) => t.slice(0, 5);
  return (
    <>
      <Rotulo texto="Peças por semana">
        <input className="campo" type="number" min={0} max={14} name={`${produto}_qtd`} defaultValue={regra.pieces_per_week} />
      </Rotulo>
      <Rotulo texto='"Roteiros prontos": dia'>
        <SelectDia nome={`${produto}_roteiros_dia`} valor={regra.scripts_due_weekday} />
      </Rotulo>
      <Rotulo texto='"Roteiros prontos": hora'>
        <input className="campo" type="time" name={`${produto}_roteiros_hora`} defaultValue={hhmm(regra.scripts_due_time)} />
      </Rotulo>
      <Rotulo texto={`${entregaRotulo}: dia`}>
        <SelectDia nome={`${produto}_entrega_dia`} valor={regra.delivery_weekday} />
      </Rotulo>
      <Rotulo texto={`${entregaRotulo}: hora`}>
        <input className="campo" type="time" name={`${produto}_entrega_hora`} defaultValue={hhmm(regra.delivery_time)} />
      </Rotulo>
      <Rotulo texto="Rodadas de ajuste incluídas" ajuda={produto === "duo" ? "Roteiro / vídeo" : "Texto / artes"}>
        <div className="flex gap-2">
          <input className="campo" type="number" min={0} max={10} name={`${produto}_rodadas_roteiro`} defaultValue={rodadas?.roteiro ?? 1} />
          <input className="campo" type="number" min={0} max={10} name={`${produto}_rodadas_final`} defaultValue={rodadas?.final ?? 1} />
        </div>
      </Rotulo>
      <div className="md:col-span-2 xl:col-span-3">
        <span className="font-titulo text-xs font-semibold text-apoio">Dias de publicação (vazio: distribuição padrão)</span>
        <div className="mt-1.5">
          <DiasDaSemana nome={`${produto}_dias`} marcados={regra.publish_weekdays ?? []} />
        </div>
      </div>
    </>
  );
}

export function CamposEditorial({ redes, direcao }: { redes: string[]; direcao: string | null }) {
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <span className="font-titulo text-xs font-semibold text-apoio">Redes do Editorial</span>
        <div className="flex gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="editorial_redes" value="instagram" defaultChecked={redes.includes("instagram")} /> Instagram
            (carrossel)
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="editorial_redes" value="linkedin" defaultChecked={redes.includes("linkedin")} /> LinkedIn
          </label>
        </div>
      </div>
      <Rotulo texto="Resumo de direção" className="md:col-span-2" ajuda="O que o cliente quer passar">
        <textarea className="campo min-h-20" name="editorial_direcao" defaultValue={direcao ?? ""} />
      </Rotulo>
    </>
  );
}

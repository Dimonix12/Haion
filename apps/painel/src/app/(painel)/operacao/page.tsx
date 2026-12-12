import { Aviso, Botao, Cartao, Etiqueta, Titulo } from "@/components/ui";
import { rodarPautaAction } from "../pauta/actions";
import { criarVagasAgora, rodarVarredura } from "./actions";

const TESTES = [
  "Voz: clone instantâneo e profissional da voz do Rubens, teste às cegas",
  "HeyGen ponta a ponta: gêmeo, consentimento, vídeo a partir do áudio, webhook, download e exclusão",
  "Vídeo: motores de avatar, FFmpeg contra Remotion, legenda padrão e emenda de trecho",
  "Bright Data: busca, 5 perfis, coleta e leitura de um post pelo link",
  "Meta (opcional): conta de teste como parceira e métricas de um Reels",
  "Custos: preço real por minuto de áudio, avatar, render, coleta e IA",
  "Aviso de IA: texto padrão e rótulo de cada rede",
];

const AGENDA = [
  ["Varredura de prazos e pendências", "a cada 15 minutos", "etapa 1"],
  ["Pauta: tema da fila ou da reserva no prazo do tema", "a cada 15 minutos", "etapa 2"],
  ["Criar vagas pela cadência (3 semanas à frente)", "diariamente", "etapa 1"],
  ["Gerar roteiros no prazo de quinta", "quinta", "etapa 2"],
  ["Coleta do motor e medições", "diariamente à noite", "depois do teste da Bright Data"],
  ["Conciliação com fornecedores", "a cada 15 minutos", "etapa 3"],
  ["Exclusões por prazo", "diariamente", "etapa 3"],
  ["Backup do banco para o R2", "diariamente", "etapa 3"],
  ["Leitura de métricas dos posts", "a cada 15 dias por post", "etapa 5"],
];

export default async function Operacao({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const sp = await searchParams;
  return (
    <>
      <Titulo sub="Trabalhos agendados, testes de fornecedor e o que está rodando.">Operação</Titulo>
      <Aviso ok={sp.ok} erro={sp.erro} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Cartao>
          <h2 className="font-titulo text-lg font-bold">Rodar agora</h2>
          <p className="mt-1 text-sm text-apoio">
            O Trigger.dev roda estes trabalhos sozinho quando estiver ligado. Os botões fazem o mesmo na hora; nenhum gera roteiro nem vídeo.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <form action={rodarVarredura}>
              <Botao type="submit">Rodar varredura de prazos</Botao>
            </form>
            <form action={criarVagasAgora}>
              <Botao variante="contorno" type="submit">
                Criar vagas pela cadência
              </Botao>
            </form>
            <form action={rodarPautaAction}>
              <Botao variante="contorno" type="submit">
                Rodar pauta (temas nas vagas)
              </Botao>
            </form>
          </div>
        </Cartao>
        <Cartao>
          <h2 className="font-titulo text-lg font-bold">Agenda</h2>
          <ul className="mt-3 flex flex-col divide-y divide-linha text-sm">
            {AGENDA.map(([nome, quando, etapa]) => (
              <li key={nome} className="flex items-center justify-between gap-3 py-2">
                <span>
                  {nome} <span className="text-apoio">· {quando}</span>
                </span>
                <Etiqueta tom={etapa === "etapa 1" || nome.startsWith("Pauta") ? "ok" : "neutro"}>{etapa}</Etiqueta>
              </li>
            ))}
          </ul>
        </Cartao>
        <Cartao>
          <h2 className="font-titulo text-lg font-bold">Testes de fornecedor (seção 22)</h2>
          <p className="mt-1 text-sm text-apoio">Nenhum cliente real entra no fluxo de vídeo antes destes testes. O registro dos resultados chega na etapa 3.</p>
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            {TESTES.map((t) => (
              <li key={t} className="flex items-start justify-between gap-3">
                <span>{t}</span>
                <Etiqueta tom="neutro">não feito</Etiqueta>
              </li>
            ))}
          </ul>
        </Cartao>
        <Cartao>
          <h2 className="font-titulo text-lg font-bold">Fila, falhas, saldos e exclusões</h2>
          <p className="mt-2 text-sm text-apoio">
            Avisos da HeyGen, fila de render, saldo dos fornecedores e exclusões em andamento aparecem aqui a partir das etapas 3 e 4.
          </p>
        </Cartao>
      </div>
    </>
  );
}

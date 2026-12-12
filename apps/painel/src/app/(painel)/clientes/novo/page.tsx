import { CamposBasicos, CamposCadencia, CamposEditorial, CamposFicha, CamposNicho, CamposRedes, Secao } from "@/components/formularios";
import { Aviso, Botao, Titulo } from "@/components/ui";
import { dbDoDono } from "@/lib/acesso";
import { hojeISO } from "@/lib/formato";
import { criarCliente } from "../actions";
import { dadosDeNicho, padroesDeCadencia } from "../dados";

export default async function NovoCliente({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const db = await dbDoDono();
  const [{ areas, profissoes }, padroes] = await Promise.all([dadosDeNicho(db), padroesDeCadencia(db)]);

  return (
    <>
      <Titulo sub="O cliente nasce em onboarding. As vagas das próximas semanas são criadas ao salvar.">Novo cliente</Titulo>
      <Aviso erro={erro} />
      <form action={criarCliente} className="flex flex-col gap-5">
        <CamposBasicos c={{ start_date: hojeISO() }} />
        <CamposNicho areas={areas} profissoes={profissoes} />
        <Secao titulo="Duo" sub="Vídeo com o clone do cliente. Fica ativo só depois do consentimento na HeyGen e do vídeo de teste aprovado; cadastro, calendário e vagas já funcionam antes.">
          <label className="flex items-center gap-2 text-sm font-semibold md:col-span-2 xl:col-span-3">
            <input type="checkbox" name="produto_duo" defaultChecked /> Contratou o Duo
          </label>
          <CamposCadencia produto="duo" regra={padroes.duo} />
        </Secao>
        <Secao titulo="Editorial" sub="Carrossel para Instagram e post para LinkedIn.">
          <label className="flex items-center gap-2 text-sm font-semibold md:col-span-2 xl:col-span-3">
            <input type="checkbox" name="produto_editorial" /> Contratou o Editorial
          </label>
          <CamposCadencia produto="editorial" regra={padroes.editorial} />
          <CamposEditorial redes={["instagram", "linkedin"]} direcao={null} />
        </Secao>
        <CamposRedes />
        <CamposFicha />
        <div className="flex justify-end">
          <Botao type="submit">Cadastrar cliente</Botao>
        </div>
      </form>
    </>
  );
}

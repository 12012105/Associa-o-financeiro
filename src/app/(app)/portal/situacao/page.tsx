import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { Cabecalho, Kpi } from "@/components/ui";
import { SeletorProprietario } from "@/components/SeletorProprietario";
import { cobrancas, proprietarioPorParametro, somar } from "@/lib/demo/dados";
import { brl } from "@/lib/demo/formato";

export default async function PortalSituacao({
  searchParams,
}: {
  searchParams: Promise<{ proprietario?: string }>;
}) {
  await exigirPapel(PAPEIS_EQUIPE);
  const { proprietario } = await searchParams;
  const dono = proprietarioPorParametro(proprietario);
  const minhas = cobrancas.filter((c) => c.proprietarioId === dono.id);
  const total = (s: string) => somar(minhas.filter((c) => c.situacao === s).map((c) => c.valor));

  return (
    <div>
      <SeletorProprietario atualId={dono.id} caminho="/portal/situacao" />
      <Cabecalho titulo="Situação financeira" subtitulo="Resumo de outubro a dezembro de 2026" />
      <div className="grid">
        <Kpi rotulo="Pago" valor={brl(total("paga"))} cor="ok" />
        <Kpi rotulo="A vencer" valor={brl(total("aberta"))} />
        <Kpi rotulo="Vencido" valor={brl(total("vencida"))} cor={total("vencida") > 0 ? "bad" : undefined} />
        <Kpi rotulo="Saldo devedor" valor={brl(total("aberta") + total("vencida"))} />
      </div>
    </div>
  );
}

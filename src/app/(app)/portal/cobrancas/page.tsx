import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { Cabecalho, Pill, Tabela } from "@/components/ui";
import { SeletorProprietario } from "@/components/SeletorProprietario";
import { cobrancas, proprietarioPorParametro } from "@/lib/demo/dados";
import { brl, dataBR } from "@/lib/demo/formato";

export default async function PortalCobrancas({
  searchParams,
}: {
  searchParams: Promise<{ proprietario?: string }>;
}) {
  await exigirPapel(PAPEIS_EQUIPE);
  const { proprietario } = await searchParams;
  const dono = proprietarioPorParametro(proprietario);
  const minhas = cobrancas.filter((c) => c.proprietarioId === dono.id);

  return (
    <div>
      <SeletorProprietario atualId={dono.id} caminho="/portal/cobrancas" />
      <Cabecalho titulo="Cobranças" subtitulo="Todas as cobranças dos seus terrenos" />
      <Tabela
        colunas={[
          { titulo: "Referência" },
          { titulo: "Terreno" },
          { titulo: "Vencimento" },
          { titulo: "Valor", direita: true },
          { titulo: "Situação" },
        ]}
        linhas={minhas.map((c) => [c.referencia, c.terreno, dataBR(c.vencimento), brl(c.valor), <Pill key="s" situacao={c.situacao} />])}
      />
    </div>
  );
}

import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { Cabecalho, Tabela } from "@/components/ui";
import { SeletorProprietario } from "@/components/SeletorProprietario";
import { pagamentos, proprietarioPorParametro } from "@/lib/demo/dados";
import { brl, dataBR } from "@/lib/demo/formato";

export default async function PortalPagamentos({
  searchParams,
}: {
  searchParams: Promise<{ proprietario?: string }>;
}) {
  await exigirPapel(PAPEIS_EQUIPE);
  const { proprietario } = await searchParams;
  const dono = proprietarioPorParametro(proprietario);
  const meus = pagamentos.filter((p) => p.proprietarioId === dono.id);

  return (
    <div>
      <SeletorProprietario atualId={dono.id} caminho="/portal/pagamentos" />
      <Cabecalho titulo="Pagamentos" subtitulo="Pagamentos confirmados pela administração" />
      <Tabela
        colunas={[
          { titulo: "Data" },
          { titulo: "Referência" },
          { titulo: "Forma", ocultarNoCelular: true },
          { titulo: "Valor", direita: true },
        ]}
        linhas={meus.map((p) => [dataBR(p.data), `${p.referencia} · ${p.terreno}`, p.forma, brl(p.valor)])}
        vazio="Nenhum pagamento confirmado ainda."
      />
      <p className="mute">Comprovantes não aparecem no portal: aqui você vê apenas a situação de cada pagamento.</p>
    </div>
  );
}

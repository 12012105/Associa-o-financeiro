import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { AvisoPrevia, Cabecalho, Tabela } from "@/components/ui";
import { BotaoPrevia } from "@/components/BotaoPrevia";
import { nomeProprietario, pagamentos } from "@/lib/demo/dados";
import { brl, dataBR } from "@/lib/demo/formato";

export default async function Pagamentos() {
  const { perfil } = await exigirPapel(PAPEIS_EQUIPE);
  const podeLancar = perfil.role === "admin" || perfil.role === "treasurer";
  const lista = pagamentos.slice().reverse();

  return (
    <div>
      <Cabecalho
        titulo="Pagamentos"
        subtitulo={`${pagamentos.length} pagamentos registrados`}
        acao={podeLancar ? <BotaoPrevia>Registrar pagamento</BotaoPrevia> : undefined}
      />
      <AvisoPrevia>Pagamentos fictícios. Pagamento confirmado não é alterado: correções são feitas por estorno e novo lançamento.</AvisoPrevia>
      <Tabela
        colunas={[
          { titulo: "Nº", ocultarNoCelular: true },
          { titulo: "Data" },
          { titulo: "Proprietário" },
          { titulo: "Terreno" },
          { titulo: "Referência", ocultarNoCelular: true },
          { titulo: "Forma", ocultarNoCelular: true },
          { titulo: "Valor", direita: true },
        ]}
        linhas={lista.map((p) => [
          p.id,
          dataBR(p.data),
          nomeProprietario(p.proprietarioId),
          p.terreno,
          p.referencia,
          p.forma,
          brl(p.valor),
        ])}
      />
    </div>
  );
}

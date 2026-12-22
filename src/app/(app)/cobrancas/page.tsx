import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { AvisoPrevia, Cabecalho } from "@/components/ui";
import { ListaCobrancas } from "@/components/ListaCobrancas";
import { BotaoPrevia } from "@/components/BotaoPrevia";
import { cobrancas, nomeProprietario } from "@/lib/demo/dados";

export default async function Cobrancas() {
  const { perfil } = await exigirPapel(PAPEIS_EQUIPE);
  const podeLancar = perfil.role === "admin" || perfil.role === "treasurer";
  const itens = cobrancas.map((c) => ({
    id: c.id,
    proprietario: nomeProprietario(c.proprietarioId),
    terreno: c.terreno,
    referencia: c.referencia,
    vencimento: c.vencimento,
    valor: c.valor,
    situacao: c.situacao,
  }));

  return (
    <div>
      <Cabecalho
        titulo="Cobranças"
        subtitulo="Taxas mensais por terreno"
        acao={podeLancar ? <BotaoPrevia>Gerar cobranças de janeiro</BotaoPrevia> : undefined}
      />
      <AvisoPrevia>Cobranças e valores fictícios. Nada é gerado de verdade nesta demonstração.</AvisoPrevia>
      <ListaCobrancas itens={itens} />
    </div>
  );
}

import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { PODE_VER_CONTATOS } from "@/lib/papeis";
import { AvisoPrevia, Cabecalho } from "@/components/ui";
import { ListaProprietarios } from "@/components/ListaProprietarios";
import { BotaoPrevia } from "@/components/BotaoPrevia";
import { proprietarios, terrenosDoProprietario } from "@/lib/demo/dados";

export default async function Proprietarios() {
  const { perfil } = await exigirPapel(PAPEIS_EQUIPE);
  const itens = proprietarios.map((p) => ({
    id: p.id,
    nome: p.nome,
    cpfFinal: p.cpfFinal,
    situacao: p.situacao,
    terrenos: terrenosDoProprietario(p.id),
    email: p.email,
    telefone: p.telefone,
  }));
  const podeEditar = perfil.role === "admin";
  const verContatos = PODE_VER_CONTATOS.includes(perfil.role);

  return (
    <div>
      <Cabecalho
        titulo="Proprietários"
        subtitulo="Somente proprietários de terrenos podem ter acesso ao portal."
        acao={podeEditar ? <BotaoPrevia>Cadastrar proprietário</BotaoPrevia> : undefined}
      />
      <AvisoPrevia>
        Cadastro fictício. O CPF nunca é guardado por inteiro: só o final e uma impressão criptográfica.
        {perfil.role === "admin" ? "" : " Você está em modo somente leitura."}
      </AvisoPrevia>
      <ListaProprietarios itens={itens} verContatos={verContatos} podeEditar={podeEditar} />
    </div>
  );
}

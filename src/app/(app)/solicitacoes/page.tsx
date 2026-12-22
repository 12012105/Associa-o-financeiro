import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { AvisoPrevia, Cabecalho, Pill, Tabela } from "@/components/ui";
import { BotaoPrevia } from "@/components/BotaoPrevia";
import { solicitacoes } from "@/lib/demo/dados";
import { dataBR } from "@/lib/demo/formato";

export default async function Solicitacoes() {
  const { perfil } = await exigirPapel(PAPEIS_EQUIPE);
  const podeEditar = perfil.role === "admin";

  return (
    <div>
      <Cabecalho
        titulo="Solicitações de acesso"
        subtitulo="Cadastros feitos no portal público, aguardando validação."
      />
      <AvisoPrevia>Solicitações fictícias. Aprovar, rejeitar ou reabrir exige justificativa e vai para a auditoria.</AvisoPrevia>
      <Tabela
        colunas={[
          { titulo: "Solicitante" },
          { titulo: "Terreno informado" },
          { titulo: "Data", ocultarNoCelular: true },
          { titulo: "Situação" },
          { titulo: "" },
        ]}
        linhas={solicitacoes.map((s) => [
          <span key="n">
            <b>{s.nome}</b>
            <br />
            <span className="mute">CPF final {s.cpfFinal}</span>
          </span>,
          s.terreno,
          dataBR(s.data),
          <span key="s">
            <Pill situacao={s.situacao} />
            {s.motivo ? (
              <>
                <br />
                <span className="mute">{s.motivo}</span>
              </>
            ) : null}
          </span>,
          podeEditar ? (
            s.situacao === "pendente" ? (
              <BotaoPrevia key="a">Analisar</BotaoPrevia>
            ) : s.situacao === "rejeitada" ? (
              <BotaoPrevia key="a" variante="sec">Reabrir</BotaoPrevia>
            ) : (
              ""
            )
          ) : (
            ""
          ),
        ])}
      />
      <div className="gap" />
      <div className="card">
        <h2>Como a administração valida</h2>
        <div className="list">
          <div className="item">1. Confere se a pessoa é proprietária do terreno informado</div>
          <div className="item">2. Confere o CPF (impressão criptográfica) com o cadastro do proprietário</div>
          <div className="item">3. Confirma que o proprietário tem ao menos um terreno ativo</div>
          <div className="item">4. Aprova ou rejeita, sempre com justificativa</div>
        </div>
      </div>
    </div>
  );
}

import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { AvisoPrevia, Cabecalho, Pill, Tabela } from "@/components/ui";
import { BotaoPrevia } from "@/components/BotaoPrevia";
import { nomeProprietario, terrenos } from "@/lib/demo/dados";
import { dataBR } from "@/lib/demo/formato";

export default async function Terrenos() {
  const { perfil } = await exigirPapel(PAPEIS_EQUIPE);
  const podeEditar = perfil.role === "admin";
  const semDono = terrenos.filter((t) => t.proprietarioId === null).length;

  return (
    <div>
      <Cabecalho titulo="Terrenos" subtitulo={`${terrenos.length} terrenos · ${semDono} sem proprietário identificado`} />
      <AvisoPrevia>
        A troca de proprietário exige justificativa e fica na auditoria. Cobranças antigas continuam com o proprietário da época.
      </AvisoPrevia>
      <Tabela
        colunas={[
          { titulo: "Terreno" },
          { titulo: "Proprietário atual" },
          { titulo: "Desde", ocultarNoCelular: true },
          { titulo: "Situação" },
          { titulo: "" },
        ]}
        linhas={terrenos.map((t) => [
          <b key="c">{t.codigo}</b>,
          nomeProprietario(t.proprietarioId),
          t.proprietarioId ? dataBR(t.desde) : "—",
          <Pill key="s" situacao={t.ativo ? "ativo" : "inativo"} />,
          podeEditar ? (
            <BotaoPrevia key="a" variante="sec">
              {t.proprietarioId ? "Trocar proprietário" : "Identificar proprietário"}
            </BotaoPrevia>
          ) : (
            ""
          ),
        ])}
      />
    </div>
  );
}

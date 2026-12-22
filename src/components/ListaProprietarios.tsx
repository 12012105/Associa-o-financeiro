"use client";

import { useMemo, useState } from "react";
import { Pill, Tabela } from "@/components/ui";
import { BotaoPrevia } from "@/components/BotaoPrevia";

export type LinhaProprietario = {
  id: number;
  nome: string;
  cpfFinal: string;
  situacao: string;
  terrenos: string[];
  email: string;
  telefone: string;
};

export function ListaProprietarios({
  itens,
  verContatos,
  podeEditar,
}: {
  itens: LinhaProprietario[];
  verContatos: boolean;
  podeEditar: boolean;
}) {
  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState("");

  const filtrados = useMemo(
    () =>
      itens.filter(
        (p) =>
          p.nome.toLowerCase().includes(busca.toLowerCase()) &&
          (!situacao || p.situacao === situacao),
      ),
    [itens, busca, situacao],
  );

  return (
    <>
      <div className="tools">
        <input
          placeholder="Buscar por nome"
          aria-label="Buscar por nome"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <select aria-label="Situação do acesso" value={situacao} onChange={(e) => setSituacao(e.target.value)}>
          <option value="">Todas as situações</option>
          <option value="liberado">Liberado</option>
          <option value="pendente">Pendente</option>
          <option value="bloqueado">Bloqueado</option>
        </select>
      </div>
      <Tabela
        colunas={[
          { titulo: "Proprietário" },
          { titulo: "CPF" },
          { titulo: "Portal" },
          { titulo: "Terrenos" },
          { titulo: "Contato", ocultarNoCelular: true },
          { titulo: "" },
        ]}
        linhas={filtrados.map((p) => [
          <b key="n">{p.nome}</b>,
          `•••.•••.•••-${p.cpfFinal.slice(2)}`,
          <Pill key="s" situacao={p.situacao} />,
          p.terrenos.join(", ") || "—",
          verContatos ? (
            <span key="c">
              {p.email}
              <br />
              <span className="mute">{p.telefone}</span>
            </span>
          ) : (
            <span key="c" className="mute">oculto para o seu perfil</span>
          ),
          podeEditar ? (
            p.situacao === "liberado" ? (
              <BotaoPrevia key="a" variante="bad">Bloquear acesso</BotaoPrevia>
            ) : (
              <BotaoPrevia key="a">Liberar acesso</BotaoPrevia>
            )
          ) : (
            ""
          ),
        ])}
        vazio="Nenhum proprietário encontrado."
      />
    </>
  );
}

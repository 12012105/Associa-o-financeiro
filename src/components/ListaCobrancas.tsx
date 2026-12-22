"use client";

import { useMemo, useState } from "react";
import { Pill, Tabela } from "@/components/ui";
import { brl, dataBR } from "@/lib/demo/formato";

export type LinhaCobranca = {
  id: number;
  proprietario: string;
  terreno: string;
  referencia: string;
  vencimento: string;
  valor: number;
  situacao: string;
};

export function ListaCobrancas({ itens }: { itens: LinhaCobranca[] }) {
  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState("");

  const filtrados = useMemo(
    () =>
      itens.filter(
        (c) =>
          `${c.proprietario} ${c.terreno}`.toLowerCase().includes(busca.toLowerCase()) &&
          (!situacao || c.situacao === situacao),
      ),
    [itens, busca, situacao],
  );

  return (
    <>
      <div className="tools">
        <select aria-label="Situação da cobrança" value={situacao} onChange={(e) => setSituacao(e.target.value)}>
          <option value="">Todas</option>
          <option value="paga">Paga</option>
          <option value="aberta">Aberta</option>
          <option value="vencida">Vencida</option>
        </select>
        <input
          placeholder="Buscar proprietário ou terreno"
          aria-label="Buscar proprietário ou terreno"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>
      <Tabela
        colunas={[
          { titulo: "Nº", ocultarNoCelular: true },
          { titulo: "Proprietário" },
          { titulo: "Terreno" },
          { titulo: "Referência" },
          { titulo: "Vencimento", ocultarNoCelular: true },
          { titulo: "Valor", direita: true },
          { titulo: "Situação" },
        ]}
        linhas={filtrados.map((c) => [
          c.id,
          c.proprietario,
          c.terreno,
          c.referencia,
          dataBR(c.vencimento),
          brl(c.valor),
          <Pill key="s" situacao={c.situacao} />,
        ])}
        vazio="Nenhuma cobrança encontrada."
      />
    </>
  );
}

import type { ReactNode } from "react";
import { rotuloSituacao } from "@/lib/demo/formato";

const COR: Record<string, string> = {
  liberado: "ok",
  pendente: "warn",
  bloqueado: "bad",
  paga: "ok",
  aberta: "warn",
  vencida: "bad",
  aprovada: "ok",
  rejeitada: "bad",
  ativo: "ok",
  inativo: "n",
};

export function Pill({ situacao }: { situacao: string }) {
  return <span className={`pill ${COR[situacao] ?? "n"}`}>{rotuloSituacao(situacao)}</span>;
}

export function Cabecalho({
  titulo,
  subtitulo,
  acao,
}: {
  titulo: string;
  subtitulo?: string;
  acao?: ReactNode;
}) {
  return (
    <div className="head">
      <div>
        <h1>{titulo}</h1>
        {subtitulo ? <p>{subtitulo}</p> : null}
      </div>
      {acao}
    </div>
  );
}

export function AvisoPrevia({ children }: { children?: ReactNode }) {
  return (
    <div className="note warn" style={{ marginBottom: 12 }}>
      <b>Demonstração.</b>{" "}
      {children ?? "Esta tela usa dados fictícios e não grava nada."}
    </div>
  );
}

export function Aviso({ children }: { children: ReactNode }) {
  return (
    <div className="note" style={{ marginBottom: 12 }}>
      {children}
    </div>
  );
}

export type Coluna = { titulo: string; direita?: boolean; ocultarNoCelular?: boolean };

export function Tabela({
  colunas,
  linhas,
  vazio = "Nada para mostrar.",
}: {
  colunas: Coluna[];
  linhas: ReactNode[][];
  vazio?: string;
}) {
  return (
    <div className="tw">
      <table>
        <thead>
          <tr>
            {colunas.map((c) => (
              <th key={c.titulo} className={`${c.direita ? "r" : ""} ${c.ocultarNoCelular ? "hide-m" : ""}`}>
                {c.titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.length === 0 ? (
            <tr>
              <td colSpan={colunas.length} className="mute">
                {vazio}
              </td>
            </tr>
          ) : (
            linhas.map((linha, i) => (
              <tr key={i}>
                {linha.map((celula, j) => (
                  <td
                    key={j}
                    className={`${colunas[j]?.direita ? "r" : ""} ${colunas[j]?.ocultarNoCelular ? "hide-m" : ""}`}
                  >
                    {celula}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export function Kpi({
  rotulo,
  valor,
  detalhe,
  cor,
}: {
  rotulo: string;
  valor: ReactNode;
  detalhe?: ReactNode;
  cor?: "ok" | "bad";
}) {
  return (
    <div className="card kpi">
      <div className="l">{rotulo}</div>
      <div className="n" style={cor ? { color: `var(--${cor})` } : undefined}>
        {valor}
      </div>
      {detalhe ? <div className="d mute">{detalhe}</div> : null}
    </div>
  );
}

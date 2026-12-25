import type { ReactNode } from "react";
import { hojeISO, rotulo } from "@/lib/formato";

const COR: Record<string, string> = {
  liberado: "ok",
  pendente: "warn",
  bloqueado: "bad",
  quitada: "ok",
  aberta: "warn",
  aguardando: "n",
  vencida: "bad",
  cancelada: "n",
  em_revisao: "warn",
  confirmado: "ok",
  rejeitado: "bad",
  desfeito: "n",
  aprovada: "ok",
  rejeitada: "bad",
  estornada: "n",
  em_preparacao: "warn",
  fechada: "ok",
  ativo: "ok",
  inativo: "n",
};

export function Pill({ situacao }: { situacao: string }) {
  return <span className={`pill ${COR[situacao] ?? "n"}`}>{rotulo(situacao)}</span>;
}

// Situação de uma cobrança: "em aberto" passa a "vencida" depois do vencimento.
// Com o mês reaberto, o que ainda não foi pago aparece como "em revisão".
export function SituacaoCobranca({ situacao, vencimento, revisao }: { situacao: string; vencimento: string; revisao?: boolean }) {
  if (revisao && situacao === "aberta") return <Pill situacao="em_revisao" />;
  const vencida = situacao === "aberta" && vencimento < hojeISO();
  return <Pill situacao={vencida ? "vencida" : situacao} />;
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

export function Aviso({ children, tipo }: { children: ReactNode; tipo?: "warn" | "bad" }) {
  return (
    <div className={`note ${tipo ?? ""}`} style={{ marginBottom: 12 }}>
      {children}
    </div>
  );
}

// Mensagem de retorno das ações (?ok=... ou ?erro=...).
export function Retorno({ ok, erro }: { ok?: string; erro?: string }) {
  if (!ok && !erro) return null;
  return (
    <div className={`note ${erro ? "bad" : "okmsg"}`} role={erro ? "alert" : "status"} style={{ marginBottom: 12 }}>
      {erro ?? ok}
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
            {colunas.map((c, i) => (
              <th key={`${c.titulo}-${i}`} className={`${c.direita ? "r" : ""} ${c.ocultarNoCelular ? "hide-m" : ""}`}>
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
  rotulo: titulo,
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
      <div className="l">{titulo}</div>
      <div className="n" style={cor ? { color: `var(--${cor})` } : undefined}>
        {valor}
      </div>
      {detalhe ? <div className="d mute">{detalhe}</div> : null}
    </div>
  );
}

// Formulário em linha com botão. `voltar` é o caminho para onde a ação retorna.
export function Form({
  action,
  voltar,
  children,
  rotulo: textoBotao,
  variante,
  pequeno,
}: {
  action: (fd: FormData) => Promise<void>;
  voltar: string;
  children?: ReactNode;
  rotulo: string;
  variante?: "sec" | "bad";
  pequeno?: boolean;
}) {
  return (
    <form action={action} className="inline">
      <input type="hidden" name="voltar" value={voltar} />
      {children}
      <button type="submit" className={`btn ${pequeno ? "sm" : ""} ${variante ?? ""}`}>
        {textoBotao}
      </button>
    </form>
  );
}

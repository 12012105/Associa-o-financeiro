import type { Dono } from "@/lib/portal";

// "Ver como": a equipe escolhe o proprietário para visualizar o portal (somente leitura).
export function SeletorProprietario({ opcoes, atualId, caminho }: { opcoes: Dono[]; atualId?: string; caminho: string }) {
  return (
    <form method="get" action={caminho} className="note noprint" style={{ marginBottom: 12 }}>
      <b>Ver como:</b>{" "}
      <select name="proprietario" defaultValue={atualId} aria-label="Ver o portal como">
        {opcoes.map((o) => <option key={o.id} value={o.id}>{o.full_name}</option>)}
      </select>{" "}
      <button type="submit" className="btn sm sec">Ver</button>
      <span className="mute"> · visualização somente leitura</span>
    </form>
  );
}

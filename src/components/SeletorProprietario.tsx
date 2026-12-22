import Link from "next/link";
import { proprietarios, terrenosDoProprietario } from "@/lib/demo/dados";

// Na demonstração, quem está logado como equipe escolhe qual proprietário "ver como".
export function SeletorProprietario({ atualId, caminho }: { atualId: number; caminho: string }) {
  const liberados = proprietarios.filter((p) => p.situacao === "liberado");
  return (
    <div className="note warn" style={{ marginBottom: 12 }}>
      <b>Portal em demonstração.</b> Você está vendo como um proprietário fictício. No sistema real, cada proprietário
      entra com o próprio login e vê somente os próprios dados.
      <div className="row" style={{ marginTop: 8 }}>
        {liberados.map((p) => (
          <Link
            key={p.id}
            href={`${caminho}?proprietario=${p.id}`}
            className={`btn sm ${p.id === atualId ? "" : "sec"}`}
            aria-current={p.id === atualId ? "true" : undefined}
          >
            {p.nome.split(" ")[0]} · {terrenosDoProprietario(p.id).join(", ")}
          </Link>
        ))}
      </div>
    </div>
  );
}

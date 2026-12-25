import Link from "next/link";
import { NovaSenha } from "./NovaSenha";

export default async function PaginaNovaSenha({ searchParams }: { searchParams: Promise<{ token_hash?: string; equipe?: string }> }) {
  const { token_hash: token, equipe } = await searchParams;
  return (
    <main className="auth">
      <div className="card">
        <h1 style={{ fontSize: 22 }}>Criar nova senha</h1>
        {typeof token === "string" && token ? (
          <NovaSenha token={token} equipe={equipe === "1"} />
        ) : (
          <>
            <p>Abra esta página pelo link que enviamos ao seu e-mail.</p>
            <Link href="/esqueci-senha" className="btn">Pedir o link</Link>
          </>
        )}
      </div>
    </main>
  );
}

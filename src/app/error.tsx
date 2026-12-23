"use client";

// Falha inesperada na página. O caso mais comum é a página ter ficado aberta enquanto o sistema era atualizado.
export default function Erro() {
  return (
    <main className="auth">
      <div className="card" role="alert">
        <h1 style={{ fontSize: 22 }}>Não foi possível concluir</h1>
        <p>
          A página pode estar desatualizada. Atualize e tente de novo. Antes de repetir um lançamento, confira se ele já
          aparece na lista.
        </p>
        <button type="button" className="btn" onClick={() => window.location.reload()}>Atualizar a página</button>
      </div>
    </main>
  );
}

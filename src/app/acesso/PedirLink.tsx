"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import { Antirrobo } from "@/components/Antirrobo";
import type { EstadoLink } from "./actions";

export function PedirLink({
  acao: acaoServidor,
  chaveSite,
  botao,
}: {
  acao: (e: EstadoLink, fd: FormData) => Promise<EstadoLink>;
  chaveSite: string;
  botao: string;
}) {
  const [estado, acao, enviando] = useActionState<EstadoLink, FormData>(acaoServidor, { tentativa: 0 });
  if (estado.enviado) {
    return (
      <div role="status">
        <p><b>Confira seu e-mail.</b> Se houver um cadastro com esse endereço, o link chega em alguns minutos. Veja também a caixa de spam.</p>
        <Link href="/login" className="btn">Voltar ao login</Link>
      </div>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => acao(fd));
      }}
    >
      <label className="rot" htmlFor="email">E-mail do cadastro</label>
      <input id="email" name="email" type="email" autoComplete="email" maxLength={254} required />
      <Antirrobo chaveSite={chaveSite} tentativa={estado.tentativa} />
      <div className="err" role="alert">{enviando ? "" : estado.erro ?? ""}</div>
      <button type="submit" className="btn" style={{ width: "100%" }} disabled={enviando}>{enviando ? "Enviando..." : botao}</button>
      <p style={{ textAlign: "center", marginTop: 12 }}><Link href="/login" style={{ color: "var(--brand)" }}>Voltar ao login</Link></p>
    </form>
  );
}

"use client";

import Link from "next/link";
import { useActionState } from "react";
import { entrar, type EstadoLogin } from "./actions";
import { BotaoEnviar } from "@/components/BotaoEnviar";

export function FormularioLogin({ erroInicial }: { erroInicial?: string }) {
  const [estado, acao] = useActionState<EstadoLogin, FormData>(entrar, {
    erro: erroInicial,
  });

  return (
    <form action={acao}>
      <label className="rot" htmlFor="email">E-mail</label>
      <input id="email" name="email" type="email" autoComplete="email" required />
      <label className="rot" htmlFor="senha">Senha</label>
      <input id="senha" name="senha" type="password" autoComplete="current-password" required />
      <div className="err" role="alert">{estado.erro ?? ""}</div>
      {estado.semConfirmar ? (
        <p style={{ margin: "0 0 8px" }}><Link href="/confirmar" style={{ color: "var(--brand)" }}>Pedir outro link de confirmação</Link></p>
      ) : null}
      <BotaoEnviar>Entrar</BotaoEnviar>
      <p style={{ textAlign: "center", marginTop: 12 }}>
        <Link href="/esqueci-senha" style={{ color: "var(--brand)" }}>Esqueci minha senha</Link>
      </p>
    </form>
  );
}

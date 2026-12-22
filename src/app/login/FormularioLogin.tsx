"use client";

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
      <BotaoEnviar>Entrar</BotaoEnviar>
    </form>
  );
}

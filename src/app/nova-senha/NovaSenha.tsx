"use client";

import Link from "next/link";
import { useActionState } from "react";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { salvarNovaSenha, type EstadoToken } from "../acesso/actions";

export function NovaSenha({ token }: { token: string }) {
  const [estado, acao] = useActionState<EstadoToken, FormData>(salvarNovaSenha, {});
  if (estado.vencido) {
    return (
      <div role="alert">
        <p>{estado.erro ? `${estado.erro} Peça um link novo para tentar outra vez.` : "Este link venceu ou já foi usado."}</p>
        <p className="mute">Se você é da equipe da associação, peça um link novo ao administrador.</p>
        <Link href="/esqueci-senha" className="btn">Pedir outro link</Link>
      </div>
    );
  }
  return (
    <form action={acao}>
      <input type="hidden" name="token" value={token} />
      <label className="rot" htmlFor="senha">Senha nova</label>
      <input id="senha" name="senha" type="password" autoComplete="new-password" placeholder="10 ou mais, com letras e números" required />
      <label className="rot" htmlFor="senha2">Repita a senha</label>
      <input id="senha2" name="senha2" type="password" autoComplete="new-password" required />
      <div className="err" role="alert">{estado.erro ?? ""}</div>
      <BotaoEnviar>Salvar senha</BotaoEnviar>
    </form>
  );
}

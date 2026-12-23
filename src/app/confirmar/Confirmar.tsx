"use client";

import Link from "next/link";
import { useActionState } from "react";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { confirmarEmail, type EstadoToken } from "../acesso/actions";

export function Confirmar({ token }: { token: string }) {
  const [estado, acao] = useActionState<EstadoToken, FormData>(confirmarEmail, {});
  if (estado.pronto) {
    return (
      <div role="status">
        <p><b>E-mail confirmado.</b> Agora a administração vai conferir seus dados e o terreno. Depois da liberação, entre com seu e-mail e senha.</p>
        <Link href="/login" className="btn">Ir para o login</Link>
      </div>
    );
  }
  if (estado.vencido) {
    return (
      <div role="alert">
        <p>Este link venceu ou já foi usado. Se você já confirmou, não precisa fazer mais nada.</p>
        <Link href="/confirmar" className="btn">Pedir outro link</Link>
      </div>
    );
  }
  return (
    <form action={acao}>
      <p>Clique no botão para confirmar que este e-mail é seu.</p>
      <input type="hidden" name="token" value={token} />
      <BotaoEnviar>Confirmar meu e-mail</BotaoEnviar>
    </form>
  );
}

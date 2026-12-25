"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { CamposSenha } from "@/components/CamposSenha";
import { erroSenha, SENHA_MINIMA, SENHA_MINIMA_EQUIPE } from "@/lib/cadastro";
import { salvarNovaSenha, type EstadoToken } from "../acesso/actions";

export function NovaSenha({ token, equipe }: { token: string; equipe: boolean }) {
  const [estado, acao, enviando] = useActionState<EstadoToken, FormData>(salvarNovaSenha, {});
  const [erroLocal, setErroLocal] = useState("");

  const minimo = equipe || estado.equipe ? SENHA_MINIMA_EQUIPE : SENHA_MINIMA;

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); // mantém o que foi digitado se houver erro
    const fd = new FormData(e.currentTarget);
    const erro = erroSenha(String(fd.get("senha") ?? ""), String(fd.get("senha2") ?? ""), minimo);
    setErroLocal(erro ?? "");
    if (!erro) startTransition(() => acao(fd));
  }

  if (estado.vencido) {
    return (
      <div role="alert">
        <p>Este link venceu ou já foi usado.</p>
        <p className="mute">Se você é da equipe da associação, peça um link novo ao administrador.</p>
        <Link href="/esqueci-senha" className="btn">Pedir outro link</Link>
      </div>
    );
  }
  return (
    <form onSubmit={enviar} noValidate>
      <input type="hidden" name="token" value={token} />
      <CamposSenha rotulo="Senha nova" minimo={minimo} />
      <div className="err" role="alert">{erroLocal || (enviando ? "" : estado.erro ?? "")}</div>
      {estado.igual && !erroLocal && !enviando ? <p style={{ fontSize: 14 }}>Quer ficar com a senha atual? <Link href="/login" style={{ color: "var(--brand)" }}>Entre com ela</Link>.</p> : null}
      <button type="submit" className="btn" style={{ width: "100%", marginTop: 8 }} disabled={enviando}>{enviando ? "Aguarde..." : "Salvar senha"}</button>
    </form>
  );
}

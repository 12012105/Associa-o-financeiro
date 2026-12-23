"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { Antirrobo } from "@/components/Antirrobo";
import { lerCadastro } from "@/lib/cadastro";
import { solicitarCadastro, type EstadoCadastro } from "./actions";

export function FormularioCadastro({ chaveSite }: { chaveSite: string }) {
  const [estado, acao, enviando] = useActionState<EstadoCadastro, FormData>(solicitarCadastro, { tentativa: 0 });
  const [erroLocal, setErroLocal] = useState("");

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); // mantém os campos preenchidos se houver erro
    const fd = new FormData(e.currentTarget);
    const { erro } = lerCadastro(fd);
    setErroLocal(erro ?? "");
    if (!erro) startTransition(() => acao(fd));
  }

  if (estado.enviado) {
    return (
      <div role="status">
        <h2>Solicitação recebida</h2>
        <p>
          <b>Falta confirmar seu e-mail.</b> Abra a mensagem que enviamos e clique no link. Veja também a caixa de spam.
          Depois disso, a administração confere seus dados e libera o acesso.
        </p>
        <p className="mute">
          Se você já tinha cadastro ou uma solicitação em aberto, nada mudou. Em caso de dúvida, fale com a administração.
        </p>
        <p><Link href="/confirmar" style={{ color: "var(--brand)" }}>Não recebi o e-mail</Link></p>
        <Link href="/login" className="btn">Voltar ao login</Link>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} noValidate>
      <label className="rot" htmlFor="nome">Nome completo</label>
      <input id="nome" name="nome" autoComplete="name" maxLength={120} />
      <label className="rot" htmlFor="cpf">CPF</label>
      <input id="cpf" name="cpf" inputMode="numeric" placeholder="000.000.000-00" autoComplete="off" maxLength={14} />
      <label className="rot" htmlFor="telefone">Telefone com DDD</label>
      <input id="telefone" name="telefone" type="tel" inputMode="tel" autoComplete="tel-national" maxLength={20} />
      <label className="rot" htmlFor="terreno">Número do terreno</label>
      <input id="terreno" name="terreno" placeholder="Se tiver mais de um, informe um deles" maxLength={40} />
      <label className="rot" htmlFor="email">E-mail</label>
      <input id="email" name="email" type="email" autoComplete="email" maxLength={254} />
      <label className="rot" htmlFor="senha">Crie uma senha</label>
      <input id="senha" name="senha" type="password" autoComplete="new-password" placeholder="10 ou mais, com letras e números" />
      <label className="rot" htmlFor="senha2">Repita a senha</label>
      <input id="senha2" name="senha2" type="password" autoComplete="new-password" />
      <label style={{ display: "flex", gap: 8, alignItems: "flex-start", margin: "12px 0", fontSize: 14 }}>
        <input type="checkbox" name="declaro" style={{ width: "auto", marginTop: 3 }} />
        <span>Declaro que sou proprietário(a) do terreno informado.</span>
      </label>
      <p className="mute" style={{ fontSize: 13 }}>
        Seus dados são usados só para a administração conferir seu cadastro e liberar o portal. O CPF é guardado de forma
        protegida: a administração vê apenas os 4 últimos números.
      </p>
      <Antirrobo chaveSite={chaveSite} tentativa={estado.tentativa} />
      <div className="err" role="alert">{erroLocal || (enviando ? "" : estado.erro ?? "")}</div>
      <button type="submit" className="btn" style={{ width: "100%" }} disabled={enviando}>
        {enviando ? "Enviando..." : "Enviar solicitação"}
      </button>
      <p style={{ textAlign: "center" }}>
        <Link href="/login" style={{ color: "var(--brand)" }}>Já tenho acesso</Link>
      </p>
    </form>
  );
}

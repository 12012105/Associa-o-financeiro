"use client";

import Link from "next/link";
import Script from "next/script";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { lerCadastro } from "@/lib/cadastro";
import { solicitarCadastro, type EstadoCadastro } from "./actions";

type Turnstile = { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id: string) => void; remove: (id: string) => void };
// A Cloudflare lança erro se o quadro já saiu da tela; isso nunca pode derrubar a página.
function seguro(f: () => void) {
  try { f(); } catch { /* o quadro não existe mais */ }
}
const turnstile = () => (window as unknown as { turnstile?: Turnstile }).turnstile;

export function FormularioCadastro({ chaveSite }: { chaveSite: string }) {
  const [estado, acao, enviando] = useActionState<EstadoCadastro, FormData>(solicitarCadastro, { tentativa: 0 });
  const [erroLocal, setErroLocal] = useState("");
  const caixa = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);

  function montar() {
    if (caixa.current && !widget.current && turnstile())
      widget.current = turnstile()!.render(caixa.current, { sitekey: chaveSite, language: "pt-br", size: "flexible" });
  }
  useEffect(() => () => {
    const id = widget.current;
    if (id) seguro(() => turnstile()?.remove(id));
    widget.current = null;
  }, []);
  // O código antirrobô só vale uma vez: renova depois de cada resposta com erro.
  useEffect(() => {
    const id = widget.current;
    if (estado.tentativa > 0 && !estado.enviado && id) seguro(() => turnstile()?.reset(id));
  }, [estado.tentativa, estado.enviado]);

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
          A administração vai conferir seus dados e o terreno. Depois da liberação, entre com o e-mail e a senha que você criou.
        </p>
        <p className="mute">
          Se você já tinha cadastro ou uma solicitação em aberto, nada mudou. Em caso de dúvida, fale com a administração.
        </p>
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
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={montar} />
      <div ref={caixa} style={{ minHeight: 65, margin: "8px 0" }} />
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

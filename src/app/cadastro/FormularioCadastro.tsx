"use client";

import Link from "next/link";
import { useState } from "react";

export function FormularioCadastro() {
  const [erro, setErro] = useState("");
  const [enviado, setEnviado] = useState(false);

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const dados = new FormData(e.currentTarget);
    const nome = String(dados.get("nome") ?? "").trim();
    const cpf = String(dados.get("cpf") ?? "").replace(/\D/g, "");
    const email = String(dados.get("email") ?? "").trim();
    const terreno = String(dados.get("terreno") ?? "").trim();
    if (!nome || cpf.length !== 11 || !email.includes("@") || !terreno) {
      setErro("Preencha nome, CPF com 11 dígitos, e-mail e terreno.");
      return;
    }
    if (!dados.get("declaro")) {
      setErro("É preciso declarar que você é o proprietário do terreno.");
      return;
    }
    setErro("");
    setEnviado(true);
  }

  if (enviado) {
    return (
      <div>
        <h2>Solicitação enviada (demonstração)</h2>
        <p>
          Em produção, sua solicitação ficaria <span className="pill warn">Pendente</span> até a administração conferir
          seus dados e o terreno informado.
        </p>
        <Link href="/login" className="btn">
          Voltar ao login
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} noValidate>
      <label className="rot" htmlFor="nome">Nome completo</label>
      <input id="nome" name="nome" autoComplete="name" />
      <label className="rot" htmlFor="cpf">CPF</label>
      <input id="cpf" name="cpf" inputMode="numeric" placeholder="000.000.000-00" autoComplete="off" />
      <label className="rot" htmlFor="email">E-mail</label>
      <input id="email" name="email" type="email" autoComplete="email" />
      <label className="rot" htmlFor="terreno">Número do terreno</label>
      <input id="terreno" name="terreno" placeholder="Ex.: Q1-L01" />
      <label style={{ display: "flex", gap: 8, alignItems: "flex-start", margin: "12px 0", fontSize: 14 }}>
        <input type="checkbox" name="declaro" style={{ width: "auto", marginTop: 3 }} />
        <span>Declaro que sou proprietário(a) do terreno informado.</span>
      </label>
      <div className="err" role="alert">{erro}</div>
      <button type="submit" className="btn" style={{ width: "100%" }}>Enviar solicitação</button>
      <p style={{ textAlign: "center" }}>
        <Link href="/login" style={{ color: "var(--brand)" }}>Já tenho acesso</Link>
      </p>
    </form>
  );
}

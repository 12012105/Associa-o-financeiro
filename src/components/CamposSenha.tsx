"use client";

import { useState } from "react";
import { regrasSenha, SENHA_MINIMA } from "@/lib/cadastro";

// Os dois campos de senha, com as regras conferidas enquanto a pessoa digita. O que foi digitado fica na tela se houver erro.
export function CamposSenha({ rotulo, minimo = SENHA_MINIMA }: { rotulo: string; minimo?: number }) {
  const [senha, setSenha] = useState("");
  const [senha2, setSenha2] = useState("");
  const [ver, setVer] = useState(false);
  const tipo = ver ? "text" : "password";
  return (
    <>
      <label className="rot" htmlFor="senha">{rotulo}</label>
      <input id="senha" name="senha" type={tipo} autoComplete="new-password" autoCapitalize="none" spellCheck={false} aria-describedby="regras-senha" value={senha} onChange={(e) => setSenha(e.target.value)} />
      <label className="rot" htmlFor="senha2">Repita a senha</label>
      <input id="senha2" name="senha2" type={tipo} autoComplete="new-password" autoCapitalize="none" spellCheck={false} value={senha2} onChange={(e) => setSenha2(e.target.value)} />
      <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8, fontSize: 14 }}>
        <input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} style={{ width: "auto" }} /> Mostrar a senha
      </label>
      <ul id="regras-senha" className="regras-senha">
        {regrasSenha(senha, senha2, minimo).map((r) => (
          <li key={r.texto} className={r.ok ? "ok" : ""}><span aria-hidden="true">{r.ok ? "✓" : "○"}</span> {r.texto}<span className="so-leitor">{r.ok ? ": certo" : ": falta"}</span></li>
        ))}
      </ul>
    </>
  );
}

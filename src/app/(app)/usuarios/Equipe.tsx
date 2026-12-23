"use client";

import { useActionState, useState } from "react";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { criarUsuario, novoLinkSenha, type EstadoLinkEquipe } from "./actions";

function LinkPronto({ link, nome }: { link: string; nome: string }) {
  const [copiado, setCopiado] = useState(false);
  const mensagem = `Olá, ${nome}! Este é o seu acesso ao sistema da Associação Estância da Lagoa. Abra o link e crie a sua senha (vale por 1 hora e só uma vez): ${link}`;
  return (
    <div className="note okmsg" role="status">
      <b>Link de {nome} pronto.</b>
      <p style={{ margin: "6px 0" }}>Envie só para essa pessoa: quem abrir o link cria a senha. Vale por 1 hora e uma única vez.</p>
      <input readOnly value={link} aria-label="Link para criar a senha" onFocus={(e) => e.target.select()} style={{ width: "100%", marginBottom: 8 }} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <a className="btn sm" href={`https://wa.me/?text=${encodeURIComponent(mensagem)}`} target="_blank" rel="noopener noreferrer">Enviar pelo WhatsApp</a>
        <button type="button" className="btn sm sec" onClick={() => navigator.clipboard.writeText(link).then(() => setCopiado(true), () => setCopiado(false))}>
          {copiado ? "Copiado" : "Copiar link"}
        </button>
      </div>
    </div>
  );
}

export function NovoUsuario() {
  const [estado, acao] = useActionState<EstadoLinkEquipe, FormData>(criarUsuario, {});
  const v = estado.valores;
  return (
    <>
      {estado.link ? <LinkPronto key={estado.link} link={estado.link} nome={estado.nome ?? ""} /> : null}
      <form action={acao} key={estado.link ?? "novo"}>
        <label className="rot" htmlFor="nu-nome">Nome completo</label>
        <input id="nu-nome" name="nome" defaultValue={v?.nome} maxLength={120} required />
        <label className="rot" htmlFor="nu-email">E-mail</label>
        <input id="nu-email" name="email" type="email" defaultValue={v?.email} autoComplete="off" required />
        <label className="rot" htmlFor="nu-funcao">Função</label>
        <select id="nu-funcao" name="funcao" key={v?.funcao} defaultValue={v?.funcao ?? "treasurer"}>
          <option value="treasurer">Tesoureiro</option>
          <option value="auditor">Auditor</option>
          <option value="leitor">Operador de leituras</option>
          <option value="admin">Administrador (acesso total)</option>
        </select>
        <label className="rot" htmlFor="nu-just">Justificativa</label>
        <input id="nu-just" name="justificativa" defaultValue={v?.justificativa} maxLength={500} placeholder="Ex.: tesoureiro eleito" required />
        <div className="err" role="alert">{estado.erro ?? ""}</div>
        <BotaoEnviar>Criar e gerar link</BotaoEnviar>
      </form>
    </>
  );
}

export function LinkSenha({ user, nome }: { user: string; nome: string }) {
  const [estado, acao] = useActionState<EstadoLinkEquipe, FormData>(novoLinkSenha, {});
  return (
    <details className="det">
      <summary>Gerar link de senha</summary>
      {estado.link ? <LinkPronto key={estado.link} link={estado.link} nome={estado.nome ?? nome} /> : (
        <form action={acao} className="inline">
          <input type="hidden" name="user" value={user} />
          <input type="hidden" name="nome" value={nome} />
          <input name="justificativa" placeholder="Justificativa" required maxLength={500} aria-label="Justificativa do link" />
          <button type="submit" className="btn sm sec">Gerar</button>
          <div className="err" role="alert">{estado.erro ?? ""}</div>
        </form>
      )}
    </details>
  );
}

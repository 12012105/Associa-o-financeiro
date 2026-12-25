"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { ItemMenu } from "@/lib/papeis";
import { Atualizacao } from "@/components/app/Atualizacao";
import { Inatividade } from "@/components/app/Inatividade";
import { Instalar } from "@/components/app/Instalar";

// Cor de cada seção do menu da administração (definidas em globals.css).
const COR_SECAO: Record<string, string> = { Cadastros: "sc-cad", "Mês": "sc-mes", Financeiro: "sc-fin", Controle: "sc-con" };

type Props = {
  nome: string;
  rotuloPapel: string;
  teste: boolean;
  pedirSenha: boolean;
  menuAdmin: ItemMenu[];
  menuPortal: ItemMenu[];
  children: React.ReactNode;
};

function ativo(caminho: string, href: string, todos: ItemMenu[]) {
  if (caminho === href) return true;
  // "/portal" e "/painel" só ficam ativos na própria rota.
  const filho = todos.some((i) => i.href !== href && i.href.startsWith(href + "/"));
  return !filho && caminho.startsWith(href + "/");
}

export function Casca({ nome, rotuloPapel, teste, pedirSenha, menuAdmin, menuPortal, children }: Props) {
  const caminho = usePathname() ?? "";
  const [aberto, setAberto] = useState(false);
  const noPortal = caminho === "/portal" || caminho.startsWith("/portal/");
  const itens = noPortal ? menuPortal : menuAdmin;

  let secaoAtual: string | undefined;
  const nav: React.ReactNode[] = [];
  for (const item of itens) {
    if (item.secao && item.secao !== secaoAtual) {
      nav.push(
        <div key={`s-${item.secao}`} className={`sep ${COR_SECAO[item.secao] ?? ""}`}>
          {item.secao}
        </div>,
      );
    }
    secaoAtual = item.secao;
    nav.push(
      <Link
        key={item.href}
        className={COR_SECAO[item.secao ?? ""]}
        href={item.href}
        aria-current={ativo(caminho, item.href, itens) ? "page" : undefined}
        onClick={() => setAberto(false)}
      >
        {item.rotulo}
      </Link>,
    );
  }

  return (
    <>
      {teste ? <div className="demo">AMBIENTE DE TESTES · dados fictícios · nada aqui é real</div> : null}
      <header className="top">
        <button
          type="button"
          className="burger"
          aria-label="Abrir ou fechar o menu"
          aria-expanded={aberto}
          onClick={() => setAberto((v) => !v)}
        >
          Menu
        </button>
        <div className="logo">
          Associação Estância da Lagoa
          <small>Sistema financeiro</small>
        </div>
        {menuPortal.length > 0 && menuAdmin.length > 0 ? (
        <div className="seg" role="group" aria-label="Área do sistema">
          <Link href="/painel" aria-current={!noPortal}>
            Administração
          </Link>
          <Link href="/portal" aria-current={noPortal}>
            Portal
          </Link>
        </div>
        ) : null}
        <form action="/api/sair" method="post">
          <button type="submit" className="sair">
            Sair
          </button>
        </form>
      </header>
      <div className="shell">
        <nav className={`side ${aberto ? "open" : ""}`} aria-label="Menu principal">
          {nav}
          <Instalar className="btn sec instalar" />
          <div className="quem">
            {nome}
            <br />
            {rotuloPapel}
          </div>
        </nav>
        <main className="conteudo">
          <Atualizacao />
          {children}
        </main>
      </div>
      {pedirSenha ? <Inatividade /> : null}
    </>
  );
}

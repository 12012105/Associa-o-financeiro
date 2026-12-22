export const PAPEIS = ["admin", "treasurer", "view", "auditor"] as const;
export type Papel = (typeof PAPEIS)[number];

export const ROTULO_PAPEL: Record<Papel, string> = {
  admin: "Administrador",
  treasurer: "Tesoureiro",
  view: "Consulta",
  auditor: "Auditor",
};

export const DESCRICAO_PAPEL: Record<Papel, string> = {
  admin: "Acesso total: usuários, lançamentos, aprovação de despesas e auditoria.",
  treasurer:
    "Lança cobranças, recebimentos e despesas. Despesas dependem de aprovação do administrador.",
  view: "Consulta saldos e relatórios, sem alterar nada.",
  auditor: "Consulta tudo, inclusive o registro de auditoria, sem alterar nada.",
};

export type ItemMenu = {
  href: string;
  rotulo: string;
  papeis: readonly Papel[];
  secao?: string;
};

// Menu da Administração. Telas marcadas como prévia usam dados fictícios.
export const MENU: readonly ItemMenu[] = [
  { href: "/painel", rotulo: "Dashboard", papeis: PAPEIS },
  { href: "/proprietarios", rotulo: "Proprietários", papeis: PAPEIS, secao: "Cadastros" },
  { href: "/terrenos", rotulo: "Terrenos", papeis: PAPEIS, secao: "Cadastros" },
  { href: "/solicitacoes", rotulo: "Solicitações de acesso", papeis: PAPEIS, secao: "Cadastros" },
  { href: "/usuarios", rotulo: "Usuários e permissões", papeis: ["admin"], secao: "Cadastros" },
  { href: "/financeiro", rotulo: "Visão financeira", papeis: PAPEIS, secao: "Financeiro (demonstração)" },
  { href: "/cobrancas", rotulo: "Cobranças", papeis: PAPEIS, secao: "Financeiro (demonstração)" },
  { href: "/pagamentos", rotulo: "Pagamentos", papeis: PAPEIS, secao: "Financeiro (demonstração)" },
  { href: "/relatorios", rotulo: "Relatórios", papeis: PAPEIS, secao: "Financeiro (demonstração)" },
  { href: "/auditoria", rotulo: "Auditoria", papeis: ["admin", "auditor"], secao: "Controle" },
];

// Menu do Portal do Associado (demonstração com dados fictícios).
export const MENU_PORTAL: readonly ItemMenu[] = [
  { href: "/portal", rotulo: "Painel", papeis: PAPEIS },
  { href: "/portal/cobrancas", rotulo: "Cobranças", papeis: PAPEIS },
  { href: "/portal/pagamentos", rotulo: "Pagamentos", papeis: PAPEIS },
  { href: "/portal/pendencias", rotulo: "Pendências", papeis: PAPEIS },
  { href: "/portal/situacao", rotulo: "Situação financeira", papeis: PAPEIS },
];

export const PODE_VER_CONTATOS: readonly Papel[] = ["admin", "treasurer"];

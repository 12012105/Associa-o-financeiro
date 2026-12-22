export const PAPEIS = ["admin", "treasurer", "view", "auditor", "leitor"] as const;
// Perfis que enxergam o painel financeiro. O leitor só acessa o módulo de leituras.
export const PAPEIS_EQUIPE = ["admin", "treasurer", "view", "auditor"] as const;
export type Papel = (typeof PAPEIS)[number];

export const ROTULO_PAPEL: Record<Papel, string> = {
  admin: "Administrador",
  treasurer: "Tesoureiro",
  view: "Consulta",
  auditor: "Auditor",
  leitor: "Operador de leituras",
};

export const DESCRICAO_PAPEL: Record<Papel, string> = {
  admin: "Acesso total: usuários, lançamentos, aprovação de despesas e auditoria.",
  treasurer:
    "Lança cobranças, recebimentos e despesas. Despesas dependem de aprovação do administrador.",
  view: "Consulta saldos e relatórios, sem alterar nada.",
  auditor: "Consulta tudo, inclusive o registro de auditoria, sem alterar nada.",
  leitor:
    "Lança as leituras mensais de água e energia. Não vê valores financeiros, proprietários nem outras áreas.",
};

export type ItemMenu = {
  href: string;
  rotulo: string;
  papeis: readonly Papel[];
  secao?: string;
};

// Menu da Administração. Telas marcadas como prévia usam dados fictícios.
export const MENU: readonly ItemMenu[] = [
  { href: "/painel", rotulo: "Dashboard", papeis: PAPEIS_EQUIPE },
  { href: "/proprietarios", rotulo: "Proprietários", papeis: PAPEIS_EQUIPE, secao: "Cadastros" },
  { href: "/terrenos", rotulo: "Terrenos", papeis: PAPEIS_EQUIPE, secao: "Cadastros" },
  { href: "/solicitacoes", rotulo: "Solicitações de acesso", papeis: PAPEIS_EQUIPE, secao: "Cadastros" },
  { href: "/usuarios", rotulo: "Usuários e permissões", papeis: ["admin"], secao: "Cadastros" },
  { href: "/financeiro", rotulo: "Visão financeira", papeis: PAPEIS_EQUIPE, secao: "Financeiro (demonstração)" },
  { href: "/cobrancas", rotulo: "Cobranças", papeis: PAPEIS_EQUIPE, secao: "Financeiro (demonstração)" },
  { href: "/pagamentos", rotulo: "Pagamentos", papeis: PAPEIS_EQUIPE, secao: "Financeiro (demonstração)" },
  { href: "/relatorios", rotulo: "Relatórios", papeis: PAPEIS_EQUIPE, secao: "Financeiro (demonstração)" },
  { href: "/leituras", rotulo: "Leituras de água e energia", papeis: ["admin", "leitor"], secao: "Leituras" },
  { href: "/auditoria", rotulo: "Auditoria", papeis: ["admin", "auditor"], secao: "Controle" },
];

// Menu do Portal do Associado (demonstração com dados fictícios).
export const MENU_PORTAL: readonly ItemMenu[] = [
  { href: "/portal", rotulo: "Painel", papeis: PAPEIS_EQUIPE },
  { href: "/portal/cobrancas", rotulo: "Cobranças", papeis: PAPEIS_EQUIPE },
  { href: "/portal/pagamentos", rotulo: "Pagamentos", papeis: PAPEIS_EQUIPE },
  { href: "/portal/pendencias", rotulo: "Pendências", papeis: PAPEIS_EQUIPE },
  { href: "/portal/situacao", rotulo: "Situação financeira", papeis: PAPEIS_EQUIPE },
];

export const PODE_VER_CONTATOS: readonly Papel[] = ["admin", "treasurer"];

export const PAPEIS = ["admin", "treasurer", "auditor", "leitor", "associado"] as const;
// Perfis que enxergam o painel financeiro. O leitor só acessa as leituras e o proprietário só o portal.
export const PAPEIS_EQUIPE = ["admin", "treasurer", "auditor"] as const;
export type Papel = (typeof PAPEIS)[number];

export const ROTULO_PAPEL: Record<Papel, string> = {
  admin: "Administrador",
  treasurer: "Tesoureiro",
  auditor: "Auditor",
  leitor: "Operador de leituras",
  associado: "Proprietário",
};

export const DESCRICAO_PAPEL: Record<Papel, string> = {
  admin: "Acesso total: cadastros, valores, fechamento, aprovação de despesas, usuários e auditoria.",
  treasurer: "Abre e fecha competências, informa a tarifa de energia, confere pagamentos e lança despesas.",
  auditor: "Consulta tudo, inclusive o registro de auditoria, sem alterar nada.",
  leitor: "Lança as leituras mensais de água e energia. Não vê valores financeiros nem proprietários.",
  associado: "Vê as cobranças dos seus terrenos e informa os pagamentos.",
};

export type ItemMenu = {
  href: string;
  rotulo: string;
  papeis: readonly Papel[];
  secao?: string;
};

export const MENU: readonly ItemMenu[] = [
  { href: "/painel", rotulo: "Dashboard", papeis: PAPEIS_EQUIPE },
  { href: "/proprietarios", rotulo: "Proprietários", papeis: PAPEIS_EQUIPE, secao: "Cadastros" },
  { href: "/terrenos", rotulo: "Terrenos", papeis: PAPEIS_EQUIPE, secao: "Cadastros" },
  { href: "/solicitacoes", rotulo: "Solicitações de acesso", papeis: PAPEIS_EQUIPE, secao: "Cadastros" },
  { href: "/importar", rotulo: "Importar planilha", papeis: ["admin"], secao: "Cadastros" },
  { href: "/usuarios", rotulo: "Usuários e permissões", papeis: ["admin"], secao: "Cadastros" },
  { href: "/leituras", rotulo: "Leituras", papeis: ["admin", "treasurer", "auditor", "leitor"], secao: "Mês" },
  { href: "/competencias", rotulo: "Fechamento do mês", papeis: PAPEIS_EQUIPE, secao: "Mês" },
  { href: "/valores", rotulo: "Valores e tarifas", papeis: PAPEIS_EQUIPE, secao: "Mês" },
  { href: "/financeiro", rotulo: "Visão financeira", papeis: PAPEIS_EQUIPE, secao: "Financeiro" },
  { href: "/cobrancas", rotulo: "Cobranças", papeis: PAPEIS_EQUIPE, secao: "Financeiro" },
  { href: "/pagamentos", rotulo: "Pagamentos", papeis: PAPEIS_EQUIPE, secao: "Financeiro" },
  { href: "/despesas", rotulo: "Despesas", papeis: PAPEIS_EQUIPE, secao: "Financeiro" },
  { href: "/relatorios", rotulo: "Relatórios", papeis: PAPEIS_EQUIPE, secao: "Financeiro" },
  { href: "/auditoria", rotulo: "Auditoria", papeis: ["admin", "auditor"], secao: "Controle" },
];

const PORTAL: readonly Papel[] = ["associado", ...PAPEIS_EQUIPE];

// Menu do Portal do Proprietário. A equipe vê o portal em modo somente leitura ("ver como").
export const MENU_PORTAL: readonly ItemMenu[] = [
  { href: "/portal", rotulo: "Painel", papeis: PORTAL, secao: "Minha situação" },
  { href: "/portal/cobrancas", rotulo: "Cobranças", papeis: PORTAL, secao: "Minha situação" },
  { href: "/portal/pagamentos", rotulo: "Pagamentos informados", papeis: PORTAL, secao: "Minha situação" },
  { href: "/portal/pendencias", rotulo: "Pendências", papeis: PORTAL, secao: "Minha situação" },
  { href: "/portal/situacao", rotulo: "Situação por terreno", papeis: PORTAL, secao: "Minha situação" },
  { href: "/portal/extrato", rotulo: "Extrato", papeis: PORTAL, secao: "Minha situação" },
  { href: "/portal/transparencia", rotulo: "Resumo financeiro", papeis: PORTAL, secao: "Transparência da associação" },
];

export const PODE_VER_CONTATOS: readonly Papel[] = ["admin", "treasurer"];

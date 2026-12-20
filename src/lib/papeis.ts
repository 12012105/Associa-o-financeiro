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

type ItemMenu = { href: string; rotulo: string; papeis: readonly Papel[] };

// Novas telas serão adicionadas aqui nas próximas etapas.
export const MENU: readonly ItemMenu[] = [
  { href: "/painel", rotulo: "Painel", papeis: PAPEIS },
  { href: "/usuarios", rotulo: "Usuários", papeis: ["admin"] },
  { href: "/auditoria", rotulo: "Auditoria", papeis: ["admin", "auditor"] },
];

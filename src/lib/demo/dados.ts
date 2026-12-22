// DADOS FICTÍCIOS de demonstração. Nada aqui vem do banco nem é real.
// Quando as migrações da Etapa 2 forem autorizadas, estas funções serão
// trocadas por consultas ao Supabase (mantendo os mesmos tipos).

export type SituacaoPortal = "liberado" | "pendente" | "bloqueado";
export type SituacaoCobranca = "paga" | "aberta" | "vencida";
export type SituacaoSolicitacao = "pendente" | "aprovada" | "rejeitada";

export type Proprietario = {
  id: number;
  nome: string;
  cpfFinal: string;
  situacao: SituacaoPortal;
  email: string;
  telefone: string;
};

export type Terreno = {
  id: number;
  codigo: string;
  proprietarioId: number | null;
  ativo: boolean;
  desde: string;
};

export type Cobranca = {
  id: number;
  proprietarioId: number;
  terreno: string;
  referencia: string;
  mes: string;
  valor: number;
  vencimento: string;
  situacao: SituacaoCobranca;
  descricao: string;
};

export type Pagamento = {
  id: number;
  proprietarioId: number;
  terreno: string;
  referencia: string;
  valor: number;
  data: string;
  forma: string;
  cobrancaId: number;
};

export type Solicitacao = {
  id: number;
  nome: string;
  cpfFinal: string;
  email: string;
  terreno: string;
  situacao: SituacaoSolicitacao;
  data: string;
  motivo?: string;
};

export type Despesa = { data: string; descricao: string; valor: number };

export const proprietarios: Proprietario[] = [
  { id: 1, nome: "Carlos Mendes", cpfFinal: "4417", situacao: "liberado", email: "carlos.mendes@exemplo.invalid", telefone: "(11) 90000-1101" },
  { id: 2, nome: "Marta Albuquerque", cpfFinal: "8820", situacao: "liberado", email: "marta.alb@exemplo.invalid", telefone: "(11) 90000-1102" },
  { id: 3, nome: "Joaquim Pereira", cpfFinal: "3156", situacao: "liberado", email: "joaquim.p@exemplo.invalid", telefone: "(11) 90000-1103" },
  { id: 4, nome: "Helena Tavares", cpfFinal: "7701", situacao: "bloqueado", email: "helena.t@exemplo.invalid", telefone: "(11) 90000-1104" },
  { id: 5, nome: "Roberto Siqueira", cpfFinal: "2290", situacao: "liberado", email: "roberto.s@exemplo.invalid", telefone: "(11) 90000-1105" },
  { id: 6, nome: "Lúcia Fontoura", cpfFinal: "5543", situacao: "liberado", email: "lucia.f@exemplo.invalid", telefone: "(11) 90000-1106" },
  { id: 7, nome: "Paulo Henrique Duarte", cpfFinal: "1038", situacao: "pendente", email: "paulo.hd@exemplo.invalid", telefone: "(11) 90000-1107" },
  { id: 8, nome: "Sônia Bastos", cpfFinal: "9962", situacao: "liberado", email: "sonia.b@exemplo.invalid", telefone: "(11) 90000-1108" },
  { id: 9, nome: "Antônio Ribeiro", cpfFinal: "6674", situacao: "liberado", email: "antonio.r@exemplo.invalid", telefone: "(11) 90000-1109" },
  { id: 10, nome: "Beatriz Nogueira", cpfFinal: "3381", situacao: "pendente", email: "bia.n@exemplo.invalid", telefone: "(11) 90000-1110" },
];

const CODIGOS: Array<[string, number | null]> = [
  ["Q1-L01", 1], ["Q1-L02", 1], ["Q1-L03", 2], ["Q1-L04", 3], ["Q2-L01", 4],
  ["Q2-L02", 5], ["Q2-L03", 6], ["Q2-L04", 6], ["Q3-L01", 7], ["Q3-L02", 8],
  ["Q3-L03", 9], ["Q3-L04", 10], ["Q4-L01", null], ["Q4-L02", 3],
];

export const terrenos: Terreno[] = CODIGOS.map(([codigo, proprietarioId], i) => ({
  id: i + 1,
  codigo,
  proprietarioId,
  ativo: true,
  desde: "2019-03-15",
}));

export const MESES: Array<[string, string]> = [
  ["2026-10", "Outubro"],
  ["2026-11", "Novembro"],
  ["2026-12", "Dezembro"],
];

function gerarCobrancas(): Cobranca[] {
  const lista: Cobranca[] = [];
  let id = 1000;
  for (const t of terrenos) {
    if (t.proprietarioId === null) continue;
    MESES.forEach(([mes, nome], k) => {
      const semente = (t.id * 7 + k * 3) % 10;
      let situacao: SituacaoCobranca;
      if (k === 0) situacao = semente < 8 ? "paga" : "vencida";
      else if (k === 1) situacao = semente < 6 ? "paga" : semente < 8 ? "vencida" : "aberta";
      else situacao = semente < 2 ? "paga" : "aberta";
      if (t.proprietarioId === 4) situacao = k === 2 ? "aberta" : "vencida";
      id += 1;
      lista.push({
        id,
        proprietarioId: t.proprietarioId as number,
        terreno: t.codigo,
        referencia: `${nome}/2026`,
        mes,
        valor: t.id % 4 === 0 ? 340 : 280,
        vencimento: `${mes}-10`,
        situacao,
        descricao: "Taxa de associação",
      });
    });
  }
  return lista;
}

export const cobrancas: Cobranca[] = gerarCobrancas();

const FORMAS = ["PIX", "Boleto", "PIX", "Transferência"];

export const pagamentos: Pagamento[] = cobrancas
  .filter((c) => c.situacao === "paga")
  .map((c, i) => ({
    id: 5000 + i,
    proprietarioId: c.proprietarioId,
    terreno: c.terreno,
    referencia: c.referencia,
    valor: c.valor,
    data: `${c.mes}-0${3 + (i % 6)}`,
    forma: FORMAS[i % 4],
    cobrancaId: c.id,
  }));

export const solicitacoes: Solicitacao[] = [
  { id: 1, nome: "Paulo Henrique Duarte", cpfFinal: "1038", email: "paulo.hd@exemplo.invalid", terreno: "Q3-L01", situacao: "pendente", data: "2026-12-18" },
  { id: 2, nome: "Beatriz Nogueira", cpfFinal: "3381", email: "bia.n@exemplo.invalid", terreno: "Q3-L04", situacao: "pendente", data: "2026-12-20" },
  { id: 3, nome: "Gilberto Matos", cpfFinal: "7712", email: "gil.m@exemplo.invalid", terreno: "Q9-L99", situacao: "rejeitada", data: "2026-12-02", motivo: "Terreno não consta no cadastro" },
];

export const despesas: Despesa[] = [
  { data: "2026-12-05", descricao: "Manutenção da portaria", valor: 1850 },
  { data: "2026-12-08", descricao: "Energia da área comum", valor: 1240.5 },
  { data: "2026-12-12", descricao: "Jardinagem", valor: 980 },
  { data: "2026-12-15", descricao: "Água da área comum", valor: 610.2 },
];

export function nomeProprietario(id: number | null): string {
  if (id === null) return "Sem proprietário (pendente)";
  return proprietarios.find((p) => p.id === id)?.nome ?? "—";
}

export function terrenosDoProprietario(id: number): string[] {
  return terrenos.filter((t) => t.proprietarioId === id).map((t) => t.codigo);
}

export function somar(valores: number[]): number {
  return valores.reduce((a, b) => a + b, 0);
}

export function totaisPorMes() {
  return MESES.map(([mes, nome]) => ({
    nome: nome.slice(0, 3),
    pago: somar(pagamentos.filter((p) => p.referencia.startsWith(nome)).map((p) => p.valor)),
    aberto: somar(cobrancas.filter((c) => c.mes === mes && c.situacao !== "paga").map((c) => c.valor)),
  }));
}

export const PROPRIETARIO_DEMO_PADRAO = 1;

export function proprietarioPorParametro(valor: string | undefined): Proprietario {
  const id = Number(valor);
  const achado = proprietarios.find((p) => p.id === id && p.situacao === "liberado");
  return achado ?? (proprietarios[0] as Proprietario);
}

export type LeituraAnterior = { terreno: string; aguaLitros: number; energiaKwh: number };

// Última leitura fictícia de cada terreno (novembro/2026).
export const leiturasAnteriores: LeituraAnterior[] = terrenos.map((t) => ({
  terreno: t.codigo,
  aguaLitros: 120000 + t.id * 3100,
  energiaKwh: 8200 + t.id * 37,
}));

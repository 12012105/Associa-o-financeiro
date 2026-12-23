// Lê a planilha-modelo (já convertida em linhas de células) e devolve as linhas para o banco conferir.
// Aqui só há tradução de formato; as regras do cadastro ficam na função importar_cadastros.
export type LinhaImportacao = { linha: number } & Record<Campo, string>;
export type Mensagem = { linha: number; texto: string };
export type Campo = (typeof CAMPOS)[number]["campo"];
type Celula = string | number | boolean | Date | null | undefined;

const CAMPOS = [
  { campo: "terreno", titulo: "Terreno", tipo: "texto" },
  { campo: "descricao", titulo: "Descrição", tipo: "texto" },
  { campo: "proprietario", titulo: "Proprietário", tipo: "texto" },
  { campo: "telefone", titulo: "Telefone", tipo: "texto" },
  { campo: "email", titulo: "E-mail", tipo: "texto" },
  { campo: "desde", titulo: "Proprietário desde", tipo: "data" },
  { campo: "contribuinte", titulo: "Contribuinte", tipo: "simnao" },
  { campo: "contribuinte_desde", titulo: "Contribuinte desde", tipo: "mes" },
  { campo: "hidrometro", titulo: "Tem hidrômetro", tipo: "simnao" },
  { campo: "hidrometro_numero", titulo: "Nº do hidrômetro", tipo: "texto" },
  { campo: "energia", titulo: "Tem medidor de energia", tipo: "simnao" },
  { campo: "energia_numero", titulo: "Nº do medidor de energia", tipo: "texto" },
] as const;

export const NOMES_CAMPOS: readonly Campo[] = CAMPOS.map((c) => c.campo);

const chave = (v: Celula) =>
  String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function dataISO(v: Celula): string {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? "invalida" : v.toISOString().slice(0, 10);
  const t = String(v ?? "").trim();
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : t;
}

function mesISO(v: Celula): string {
  const m = typeof v === "string" ? /^(\d{1,2})[/.-](\d{4})$/.exec(v.trim()) : null;
  const iso = m ? `${m[2]}-${m[1].padStart(2, "0")}-01` : dataISO(v);
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(0, 7)}-01` : iso;
}

function simNao(v: Celula): string {
  if (typeof v === "boolean") return v ? "sim" : "nao";
  const t = chave(v);
  return t === "s" || t === "sim" ? "sim" : t === "n" || t === "nao" ? "nao" : t;
}

export function lerPlanilha(tabela: Celula[][]): { linhas: LinhaImportacao[]; erros: Mensagem[]; ignoradas: string[]; erro?: string } {
  const vazio = { linhas: [], erros: [], ignoradas: [] };
  const topo = tabela.findIndex((l, i) => i < 10 && l.some((c) => chave(c) === "terreno"));
  if (topo < 0) return { ...vazio, erro: 'Não encontrei a coluna "Terreno". Use a planilha-modelo, sem mudar os títulos.' };
  const titulos = tabela[topo].map(chave);
  const colunas = CAMPOS.map((c) => ({ ...c, i: titulos.indexOf(chave(c.titulo)) }));
  const faltam = colunas.filter((c) => c.i < 0).map((c) => c.titulo);
  if (faltam.length) return { ...vazio, erro: `Faltam colunas na planilha: ${faltam.join(", ")}. Baixe o modelo de novo.` };
  const conhecidas = new Set(colunas.map((c) => c.i));
  const ignoradas = tabela[topo].filter((t, i) => !conhecidas.has(i) && chave(t)).map((t) => String(t).trim());

  const linhas: LinhaImportacao[] = [];
  const erros: Mensagem[] = [];
  tabela.slice(topo + 1).forEach((celulas, n) => {
    const linha = topo + n + 2; // número da linha no Excel
    if (!colunas.some((c) => String(celulas[c.i] ?? "").trim())) return;
    const r = { linha } as LinhaImportacao;
    for (const c of colunas) {
      const v = celulas[c.i];
      if (c.tipo === "texto") {
        if (v instanceof Date) erros.push({ linha, texto: `O Excel transformou "${c.titulo}" em data. Formate a célula como Texto e digite de novo.` });
        r[c.campo] = v instanceof Date ? "" : String(v ?? "").trim();
      } else r[c.campo] = c.tipo === "data" ? dataISO(v) : c.tipo === "mes" ? mesISO(v) : simNao(v);
    }
    linhas.push(r);
  });
  if (!linhas.length) return { ...vazio, erro: "A aba Cadastro não tem nenhuma linha preenchida." };
  return { linhas, erros, ignoradas };
}

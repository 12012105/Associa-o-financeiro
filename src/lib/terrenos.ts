// Ordem e busca da lista de terrenos. Códigos como 1A, 10B ou só 7: a letra final agrupa, o número ordena.
export const letraDoCodigo = (codigo: string) => /^\d+\s*-?\s*([a-z]+)$/i.exec(codigo.trim())?.[1].toUpperCase() ?? "";

const simples = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export function compararCodigos(a: string, b: string): number {
  const la = letraDoCodigo(a), lb = letraDoCodigo(b);
  if (la !== lb) return !la ? 1 : !lb ? -1 : la.localeCompare(lb); // sem letra por último
  return a.localeCompare(b, "pt-BR", { numeric: true, sensitivity: "base" });
}

// Código: pelo começo ("1A", "10"). Nome: qualquer parte, em qualquer ordem, sem ligar para acento.
export function combinaBusca(busca: string, codigo: string, nomes: string[]): boolean {
  const q = simples(busca);
  if (!q) return true;
  if (simples(codigo).replace(/ /g, "").startsWith(q.replace(/ /g, ""))) return true;
  return nomes.some((n) => { const alvo = simples(n); return q.split(" ").every((p) => alvo.includes(p)); });
}

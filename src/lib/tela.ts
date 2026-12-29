// Avisa o Áureo (vigia dos sistemas) que uma tela deu erro. Vai só o tipo do erro: nunca texto, endereço, nome ou valor.
export type Sinal = "pagina" | "navegador" | "versao";
export const SINAIS: readonly Sinal[] = ["pagina", "navegador", "versao"];

// null = não é defeito do sistema (internet caiu, página fechada no meio).
export function classificar(erro: unknown, padrao: Sinal): Sinal | null {
  const { name = "", message = "" } = (erro ?? {}) as Partial<Error>, t = `${name} ${message}`;
  if (/ChunkLoadError|Loading (CSS )?chunk|dynamically imported module|find Server Action/i.test(t)) return "versao"; // página aberta durante uma atualização
  if (/Failed to fetch|NetworkError|Load failed|AbortError|network connection|ResizeObserver/i.test(t)) return null;
  return padrao;
}

const enviados = new Set<Sinal>();
export function avisarTela(sinal: Sinal | null) {
  if (!sinal || enviados.has(sinal)) return; // uma vez por página aberta
  enviados.add(sinal);
  fetch("/api/tela", { method: "POST", body: sinal, headers: { "content-type": "text/plain" }, keepalive: true }).catch(() => {});
}

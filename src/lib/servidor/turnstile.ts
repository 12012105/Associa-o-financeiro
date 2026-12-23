import "server-only";

// Chaves oficiais de TESTE da Cloudflare (públicas, sempre aprovam). Só valem fora da produção.
const TESTE_SITE = "1x00000000000000000000AA";
const TESTE_SEGREDO = "1x0000000000000000000000000000000AA";

export function configTurnstile(): { site: string; segredo: string; teste: boolean } | null {
  const site = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  const segredo = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (site && segredo) return { site, segredo, teste: false };
  if (process.env.VERCEL_ENV === "production") return null;
  return { site: TESTE_SITE, segredo: TESTE_SEGREDO, teste: true };
}

export async function verificarTurnstile(token: string, ip: string): Promise<boolean> {
  const cfg = configTurnstile();
  if (!cfg || !token || token.length > 2048) return false;
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret: cfg.segredo, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    return ((await r.json()) as { success?: boolean }).success === true;
  } catch {
    return false;
  }
}

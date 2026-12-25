import "server-only";
import { createHmac, randomInt } from "node:crypto";

// PIN do acesso rápido. No banco fica só o HMAC, feito com a chave do servidor e diferente para cada proprietário.
export function hmacPin(owner: string, pin: string): string | null {
  const k = (process.env.CPF_HMAC_KEY ?? "").trim();
  return k.length >= 32 ? createHmac("sha256", k).update(`pin:${owner}:${pin}`).digest("hex") : null;
}

// Fora os que qualquer um tentaria primeiro: repetidos, sequências e anos.
export function pinFraco(pin: string): boolean {
  const passo = (n: number) => [1, 2, 3].every((i) => Number(pin[i]) - Number(pin[i - 1]) === n);
  return new Set(pin).size < 3 || passo(1) || passo(-1) || /^(19|20)/.test(pin);
}

export function sortearPin(): string {
  for (;;) {
    const pin = String(randomInt(0, 10000)).padStart(4, "0");
    if (!pinFraco(pin)) return pin;
  }
}

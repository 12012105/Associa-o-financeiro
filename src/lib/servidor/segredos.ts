import "server-only";
import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { lerConfigSupabase } from "@/lib/supabase/config";

// Segredos do servidor. Este módulo nunca pode ser importado por componente do navegador
// ("server-only" faz o build falhar) e nenhum valor daqui pode ir para log ou mensagem.

// Formato do HMAC do CPF: HMAC-SHA256(chave, "cpf:" + 11 dígitos), em hexadecimal minúsculo.
// NÃO mudar o formato nem a chave da versão 1: os CPFs gravados deixariam de ser reconhecidos.
export const VERSAO_CHAVE_CPF = 1;

function chaveHmac(): string | null {
  const k = (process.env.CPF_HMAC_KEY ?? "").trim();
  return k.length >= 32 ? k : null;
}

export function hmacCpf(cpf: string): string | null {
  const k = chaveHmac();
  return k ? createHmac("sha256", k).update(`cpf:${cpf}`).digest("hex") : null;
}

export function hmacIp(ip: string): string | null {
  const k = chaveHmac();
  return k ? createHmac("sha256", k).update(`ip:${ip}`).digest("hex") : null;
}

// Cliente público, separado da sessão do navegador: serve para os links de e-mail (confirmar e nova senha).
export function clienteAvulso() {
  const { url, chave } = lerConfigSupabase();
  return createClient(url, chave, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, flowType: "implicit" },
  });
}

// Cliente com a chave de servidor. O banco só deixa essa chave executar as funções do cadastro.
export function clienteServidor() {
  const chave = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  if (!chave) return null;
  return createClient(lerConfigSupabase().url, chave, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

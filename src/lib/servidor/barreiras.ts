import "server-only";
import { headers } from "next/headers";
import { clienteServidor, hmacIp } from "@/lib/servidor/segredos";
import { verificarTurnstile } from "@/lib/servidor/turnstile";

export const INDISPONIVEL = "Serviço temporariamente indisponível. Tente mais tarde ou fale com a administração.";

// Antirrobô e limite de tentativas das páginas públicas. Devolve a mensagem de erro, ou null se passou.
export async function passarBarreiras(fd: FormData, origem: string): Promise<string | null> {
  const servidor = clienteServidor();
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "desconhecido";
  const ipHash = hmacIp(ip);
  if (!servidor || !ipHash) {
    console.error(`${origem}: variáveis de servidor ausentes`);
    return INDISPONIVEL;
  }
  if (!(await verificarTurnstile(String(fd.get("cf-turnstile-response") ?? ""), ip)))
    return "Não foi possível confirmar que você não é um robô. Tente de novo.";
  const limite = await servidor.rpc("permitir_tentativa_cadastro", { p_ip_hash: ipHash });
  if (limite.error) {
    console.error(`${origem}: limite`, limite.error.code || "sem código");
    return INDISPONIVEL;
  }
  return limite.data === true ? null : "Muitas tentativas em pouco tempo. Aguarde uma hora e tente de novo.";
}

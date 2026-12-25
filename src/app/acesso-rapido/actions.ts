"use server";

import { redirect } from "next/navigation";
import { INDISPONIVEL, passarBarreiras } from "@/lib/servidor/barreiras";
import { hmacPin } from "@/lib/servidor/pin";
import { clienteServidor } from "@/lib/servidor/segredos";
import { createClient } from "@/lib/supabase/server";

export type EstadoEntrada = { erro?: string; tentativa: number };

// A mesma resposta para lote sem acesso, PIN errado e acesso travado: não revela quem usa o acesso rápido.
const ERRADO = "Não foi possível entrar. Confira o lote e o PIN. Depois de 5 erros o acesso trava, e só a administração libera.";

export async function entrarRapido(anterior: EstadoEntrada, fd: FormData): Promise<EstadoEntrada> {
  const tentativa = anterior.tentativa + 1;
  const lote = String(fd.get("lote") ?? "").trim();
  const pin = String(fd.get("pin") ?? "").trim();
  if (!lote || lote.length > 40) return { erro: "Digite o número do lote.", tentativa };
  if (!/^\d{4}$/.test(pin)) return { erro: "O PIN tem 4 números.", tentativa };
  const barrado = await passarBarreiras(fd, "acesso rápido");
  if (barrado) return { erro: barrado, tentativa };
  const servidor = clienteServidor();
  if (!servidor) return { erro: INDISPONIVEL, tentativa };

  const c = await servidor.rpc("acesso_rapido_candidatos", { p_lote: lote });
  if (c.error) {
    console.error("acesso rápido: lote", c.error.code || "sem código");
    return { erro: INDISPONIVEL, tentativa };
  }
  const hmacs = Object.fromEntries(((c.data ?? []) as string[]).map((o) => [o, hmacPin(o, pin)]));
  const e = await servidor.rpc("acesso_rapido_entrar", { p_lote: lote, p_hmacs: hmacs });
  if (e.error) {
    console.error("acesso rápido: entrar", e.error.code || "sem código");
    return { erro: INDISPONIVEL, tentativa };
  }
  const r = e.data as { situacao: string; email?: string };
  if (r.situacao !== "ok" || !r.email) return { erro: ERRADO, tentativa };

  // Só depois de o banco aprovar o PIN o servidor abre a sessão, com um código de uso único que não sai daqui.
  const link = await servidor.auth.admin.generateLink({ type: "magiclink", email: r.email });
  const token = link.data?.properties?.hashed_token;
  const s = await createClient();
  const sessao = token ? await s.auth.verifyOtp({ token_hash: token, type: "magiclink" }) : null;
  if (!sessao || sessao.error) {
    console.error("acesso rápido: sessão", link.error?.code ?? sessao?.error?.code ?? "sem código");
    return { erro: INDISPONIVEL, tentativa };
  }
  await s.rpc("registrar_evento_auditoria", { p_acao: "LOGIN" });
  redirect("/portal");
}

"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { exigirPapel } from "@/lib/auth";
import { texto } from "@/lib/acao";
import { clienteServidor } from "@/lib/servidor/segredos";
import { hmacPin, sortearPin } from "@/lib/servidor/pin";
import { createClient } from "@/lib/supabase/server";

export type EstadoRapido = { erro?: string; ok?: string; pin?: string; em?: number };
type Cliente = Awaited<ReturnType<typeof createClient>>;
type Erro = { code?: string; message: string } | null;
const FALHOU = "Não foi possível concluir. Nada foi alterado.";
const mensagem = (e: NonNullable<Erro>) => (e.code === "P0001" ? e.message : FALHOU);

// O PIN aparece uma única vez, só para o administrador que pediu. Nunca vai para log ou banco.
async function comPin(s: Cliente, owner: string, gravar: (hmac: string, vizinhos: Record<string, string>) => PromiseLike<{ error: Erro }>): Promise<EstadoRapido> {
  const v = await s.rpc("acesso_rapido_vizinhos", { p_owner: owner });
  if (v.error) return { erro: mensagem(v.error) };
  const vizinhos = (v.data ?? []) as string[];
  for (let i = 0; i < 5; i++) {
    const pin = sortearPin();
    const h = hmacPin(owner, pin);
    if (!h) return { erro: "Falta a chave do servidor. Fale com o suporte." };
    const { error } = await gravar(h, Object.fromEntries(vizinhos.map((x) => [x, hmacPin(x, pin)!])));
    if (!error) return { pin, em: Date.now() };
    if (error.code !== "PIN01") return { erro: mensagem(error) };
  }
  return { erro: "Não foi possível sortear o PIN. Tente de novo." };
}

export async function criarRapido(_a: EstadoRapido, fd: FormData): Promise<EstadoRapido> {
  await exigirPapel(["admin"]);
  const owner = texto(fd, "owner");
  const justificativa = texto(fd, "justificativa").slice(0, 500);
  if (!justificativa) return { erro: "Informe a justificativa." };
  const servidor = clienteServidor();
  if (!servidor) return { erro: "Falta a chave do servidor. Fale com o suporte." };
  const s = await createClient();
  const { data: dono } = await s.from("owners").select("full_name, profile_id").eq("id", owner).maybeSingle();
  if (!dono) return { erro: "Proprietário não encontrado." };
  if (dono.profile_id) return { erro: "Este proprietário já tem acesso ao portal." };

  // Conta sem senha e com endereço interno, que não recebe e-mail. Nasce inativa: quem libera é a função do banco.
  const novo = await servidor.auth.admin.createUser({
    email: `rapido-${randomUUID()}@acesso.estanciadalagoa.vercel.app`, email_confirm: true, user_metadata: { full_name: dono.full_name },
  });
  if (novo.error || !novo.data.user) {
    console.error("acesso rápido: criar", novo.error?.code ?? "sem código");
    return { erro: FALHOU };
  }
  const user = novo.data.user.id;
  const r = await comPin(s, owner, (h, v) => s.rpc("criar_acesso_rapido", { p_owner: owner, p_user: user, p_pin_hmac: h, p_vizinhos: v, p_justificativa: justificativa }));
  if (!r.pin) {
    const apagar = await servidor.auth.admin.deleteUser(user);
    if (apagar.error) console.error("acesso rápido: limpeza", apagar.error.code ?? "sem código");
  }
  revalidatePath(`/proprietarios/${owner}`);
  return r;
}

export async function trocarPin(_a: EstadoRapido, fd: FormData): Promise<EstadoRapido> {
  await exigirPapel(["admin"]);
  const owner = texto(fd, "owner");
  const s = await createClient();
  const r = await comPin(s, owner, (h, v) => s.rpc("trocar_pin_acesso_rapido", { p_owner: owner, p_pin_hmac: h, p_vizinhos: v, p_justificativa: texto(fd, "justificativa").slice(0, 500) }));
  revalidatePath(`/proprietarios/${owner}`);
  return r;
}

export async function destravar(_a: EstadoRapido, fd: FormData): Promise<EstadoRapido> {
  await exigirPapel(["admin"]);
  const owner = texto(fd, "owner");
  const { error } = await (await createClient()).rpc("destravar_acesso_rapido", { p_owner: owner, p_justificativa: texto(fd, "justificativa").slice(0, 500) });
  if (error) return { erro: mensagem(error) };
  revalidatePath(`/proprietarios/${owner}`);
  return { ok: "Acesso destravado. O PIN continua o mesmo." };
}

export async function desligar(_a: EstadoRapido, fd: FormData): Promise<EstadoRapido> {
  await exigirPapel(["admin"]);
  const owner = texto(fd, "owner");
  const { error } = await (await createClient()).rpc("desligar_acesso_rapido", { p_owner: owner, p_justificativa: texto(fd, "justificativa").slice(0, 500) });
  if (error) return { erro: mensagem(error) };
  revalidatePath(`/proprietarios/${owner}`);
  return { ok: "Acesso rápido desligado. O aparelho que estava conectado perdeu o acesso." };
}

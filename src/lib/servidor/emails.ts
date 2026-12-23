import "server-only";
import { clienteAvulso } from "@/lib/servidor/segredos";

// Quem envia é o Supabase, pelo SMTP configurado no painel. Os modelos estão em docs/EMAILS-SUPABASE.md.
// Nunca informar ao visitante se o e-mail existe: falhas vão só para o log, sem o endereço.
export async function enviarConfirmacao(email: string): Promise<void> {
  const { error } = await clienteAvulso().auth.resend({ type: "signup", email });
  if (error) console.error("email: confirmação", error.code ?? "sem código");
}

export async function enviarRecuperacao(email: string): Promise<void> {
  const { error } = await clienteAvulso().auth.resetPasswordForEmail(email);
  if (error) console.error("email: recuperação", error.code ?? "sem código");
}

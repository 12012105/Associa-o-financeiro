import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type Cliente = Awaited<ReturnType<typeof createClient>>;
type Resultado = { error: { message: string } | null };

// Caminho de retorno vindo do formulário (só caminhos internos, sem parâmetros).
export function destino(fd: FormData, padrao: string): string {
  const v = String(fd.get("voltar") ?? "");
  return v.startsWith("/") && !v.startsWith("//") ? v.split("?")[0] : padrao;
}

function limpar(msg: string): string {
  if (/permission denied|row-level security|violates row/i.test(msg)) return "Sem permissão para essa ação.";
  if (/duplicate key|unique constraint/i.test(msg)) return "Já existe um registro com esses dados.";
  if (/violates check constraint|invalid input syntax|out of range/i.test(msg)) return "Valor inválido. Confira os campos preenchidos.";
  if (/violates foreign key/i.test(msg)) return "Registro relacionado não encontrado.";
  return msg.length > 240 ? msg.slice(0, 240) + "…" : msg;
}

export function texto(fd: FormData, campo: string): string {
  return String(fd.get(campo) ?? "").trim();
}

export function numeroDe(fd: FormData, campo: string): number {
  return Number(texto(fd, campo).replace(/\./g, "").replace(",", "."));
}

// Número em formato brasileiro ou simples. "1.234,5" -> 1234.5 ; "12.5" -> 12.5
export function numeroFlex(valor: string): number {
  const v = valor.trim();
  if (v.includes(",")) return Number(v.replace(/\./g, "").replace(",", "."));
  return Number(v);
}

// Executa uma chamada ao banco e volta para a página com uma mensagem de sucesso ou erro.
export async function executar(
  fd: FormData,
  padrao: string,
  mensagemOk: string,
  fn: (s: Cliente) => PromiseLike<Resultado>,
): Promise<never> {
  const caminho = destino(fd, padrao);
  const supabase = await createClient();
  const { error } = await fn(supabase);
  if (error) redirect(`${caminho}?erro=${encodeURIComponent(limpar(error.message))}`);
  redirect(`${caminho}?ok=${encodeURIComponent(mensagemOk)}`);
}

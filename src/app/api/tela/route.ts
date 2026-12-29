import { NextResponse, type NextRequest } from "next/server";
import { SINAIS } from "@/lib/tela";

export const dynamic = "force-dynamic";
const OFICIAL = "estanciadalagoa.vercel.app";
const AUREO = process.env.AUREO_TELA_TESTE ?? "https://aureo-nucleo.agenteaureo.workers.dev/tela";

// Repassa ao Áureo que uma tela deu erro. Passa pelo servidor para o Áureo não receber nada de quem estava usando.
export async function POST(request: NextRequest) {
  const vazio = new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  try {
    const host = request.headers.get("host") ?? "", origem = request.headers.get("origin");
    if (host !== OFICIAL && !process.env.AUREO_TELA_TESTE) return vazio; // prévia e teste não avisam
    if (!origem || new URL(origem).host !== host || Number(request.headers.get("content-length") ?? 99) > 12) return vazio;
    const lido = await request.text(), sinal = SINAIS.find((s) => s === lido);
    if (sinal) await fetch(AUREO, { method: "POST", body: `associacao ${sinal}`, signal: AbortSignal.timeout(3000) });
  } catch {
    // O aviso nunca pode atrapalhar quem está usando.
  }
  return vazio;
}

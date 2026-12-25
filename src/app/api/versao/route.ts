import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Versão publicada, para o aplicativo aberto saber que há uma nova. Não tem dado do sistema.
export async function GET() {
  return NextResponse.json({ versao: process.env.NEXT_PUBLIC_VERSAO ?? "local" }, { headers: { "Cache-Control": "no-store" } });
}

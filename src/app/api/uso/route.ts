import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_USO, LIMITE_SEM_USO } from "@/lib/uso";

// Quem marca a hora do último uso e encerra o acesso vencido é o middleware. Aqui só responde quanto falta.
export async function GET(request: NextRequest) {
  const uso = Number(request.cookies.get(COOKIE_USO)?.value ?? 0);
  const restante = uso ? Math.max(0, LIMITE_SEM_USO - (Date.now() - uso)) : LIMITE_SEM_USO;
  return NextResponse.json({ restante }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST() {
  return new NextResponse(null, { status: 204 });
}

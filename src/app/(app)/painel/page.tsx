import Link from "next/link";
import { redirect } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { DESCRICAO_PAPEL, ROTULO_PAPEL } from "@/lib/papeis";
import { Aviso, Cabecalho, Kpi } from "@/components/ui";
import { brl, hojeISO, mesCurto, somar } from "@/lib/formato";

type Cob = { valor: string; situacao: string; vencimento: string; competencia_id: string; competencias: { ref: string } | null };

export default async function Painel({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const { perfil } = await exigirUsuario();
  const { aviso } = await searchParams;
  if (perfil.role === "leitor") redirect("/leituras");
  if (perfil.role === "associado") redirect("/portal");
  const supabase = await createClient();
  const hoje = hojeISO();

  const [cob, sol, desp, comp, aud] = await Promise.all([
    supabase.from("cobrancas").select("valor, situacao, vencimento, competencia_id, competencias(ref)").is("cancelada_em", null).limit(5000),
    supabase.from("access_requests").select("id", { count: "exact", head: true }).eq("status", "pendente"),
    supabase.from("despesas").select("id", { count: "exact", head: true }).eq("status", "aguardando"),
    supabase.from("competencias").select("ref, status").order("ref", { ascending: false }).limit(1).maybeSingle(),
    perfil.role === "admin" || perfil.role === "auditor" ? supabase.rpc("contar_auditoria") : Promise.resolve(null),
  ]);
  const lista = (cob.data ?? []) as unknown as Cob[];
  const abertas = lista.filter((c) => c.situacao === "aberta");
  const vencidas = abertas.filter((c) => c.vencimento < hoje);
  const aguardando = lista.filter((c) => c.situacao === "aguardando");
  const quitadas = lista.filter((c) => c.situacao === "quitada");
  const ultima = comp.data as unknown as { ref: string; status: string } | null;

  const porMes = new Map<string, { pago: number; aberto: number }>();
  for (const c of lista) {
    const k = c.competencias?.ref ?? "";
    const m = porMes.get(k) ?? { pago: 0, aberto: 0 };
    if (c.situacao === "quitada") m.pago += Number(c.valor);
    else m.aberto += Number(c.valor);
    porMes.set(k, m);
  }
  const meses = [...porMes.entries()].sort().slice(-6);
  const maximo = Math.max(...meses.flatMap(([, m]) => [m.pago, m.aberto]), 1);

  return (
    <div>
      {aviso === "sem-permissao" ? <Aviso tipo="bad">Você não tem permissão para acessar essa página.</Aviso> : null}
      <Cabecalho titulo={`Olá, ${perfil.full_name || perfil.email}`} subtitulo={`Seu perfil: ${ROTULO_PAPEL[perfil.role]}. ${DESCRICAO_PAPEL[perfil.role]}`} />
      <div className="grid">
        <Kpi rotulo="Em aberto" valor={brl(somar(abertas.map((c) => c.valor)))} detalhe={`${abertas.length} cobrança(s)`} />
        <Kpi rotulo="Vencido" valor={brl(somar(vencidas.map((c) => c.valor)))} cor={vencidas.length ? "bad" : undefined} detalhe={`${vencidas.length} cobrança(s)`} />
        <Kpi rotulo="Aguardando conferência" valor={aguardando.length} detalhe={<Link href="/pagamentos" style={{ color: "var(--brand)" }}>Conferir</Link>} />
        <Kpi rotulo="Quitado" valor={brl(somar(quitadas.map((c) => c.valor)))} cor="ok" detalhe={`${quitadas.length} cobrança(s)`} />
      </div>
      <div className="gap" />
      <div className="grid2">
        <div className="card">
          <h2>Quitado e em aberto por mês</h2>
          <div className="bars" role="img" aria-label="Quitado e em aberto por mês">
            {meses.map(([ref, m]) => (
              <div className="b" key={ref}>
                <div className="pares">
                  <div className="col" style={{ height: `${Math.round((m.pago / maximo) * 100)}%` }} />
                  <div className="col o" style={{ height: `${Math.round((m.aberto / maximo) * 100)}%` }} />
                </div>
                <span>{mesCurto(ref)}</span>
              </div>
            ))}
          </div>
          <p className="mute">Azul: quitado · Laranja: em aberto</p>
        </div>
        <div className="card">
          <h2>Precisa de atenção</h2>
          <div className="list">
            <div className="item"><span>Competência atual: {ultima ? `${mesCurto(ultima.ref)} (${ultima.status === "fechada" ? "fechada" : "em preparação"})` : "nenhuma"}</span><Link className="btn sm sec" href="/competencias">Abrir</Link></div>
            <div className="item"><span>{sol.count ?? 0} solicitação(ões) de acesso</span><Link className="btn sm sec" href="/solicitacoes">Ver</Link></div>
            <div className="item"><span>{desp.count ?? 0} despesa(s) aguardando aprovação</span><Link className="btn sm sec" href="/despesas">Ver</Link></div>
            <div className="item"><span>{vencidas.length} cobrança(s) vencida(s)</span><Link className="btn sm sec" href="/cobrancas?s=vencida">Ver</Link></div>
            {aud ? <div className="item"><span>{String(aud.data ?? "—")} registros de auditoria</span><Link className="btn sm sec" href="/auditoria">Ver</Link></div> : null}
          </div>
        </div>
      </div>
    </div>
  );
}

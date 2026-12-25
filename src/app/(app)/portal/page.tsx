import Link from "next/link";
import { Aviso, Cabecalho, Kpi, SituacaoCobranca } from "@/components/ui";
import { SeletorProprietario } from "@/components/SeletorProprietario";
import { cobrancasDoDono, donoDoPortal, emRevisao } from "@/lib/portal";
import { brl, dataBR, hojeISO, mesCurto, rotulo, somar } from "@/lib/formato";

export default async function PortalPainel({ searchParams }: { searchParams: Promise<{ proprietario?: string }> }) {
  const { proprietario } = await searchParams;
  const { dono, opcoes, somenteVer, supabase } = await donoDoPortal(proprietario);
  if (!dono)
    return <div>{somenteVer ? <Aviso>Nenhum proprietário cadastrado.</Aviso> : <Aviso tipo="warn">Seu acesso ao portal não está liberado ou ainda não foi vinculado a um proprietário. Fale com a administração.</Aviso>}</div>;
  const todas = await cobrancasDoDono(supabase, dono.id);
  const abertas = todas.filter((c) => c.situacao !== "quitada");
  const vencidas = abertas.filter((c) => c.situacao === "aberta" && !emRevisao(c) && c.vencimento < hojeISO());
  const aguardando = todas.filter((c) => c.situacao === "aguardando");
  const { data: terrenos } = await supabase.from("lot_owners").select("lots(code)").eq("owner_id", dono.id).is("valid_to", null);
  const codigos = ((terrenos ?? []) as unknown as { lots: { code: string } | null }[]).map((t) => t.lots?.code).filter(Boolean);

  return (
    <div>
      {somenteVer ? <SeletorProprietario opcoes={opcoes} atualId={dono.id} caminho="/portal" /> : null}
      <Cabecalho titulo={`Olá, ${dono.full_name.split(" ")[0]}`} subtitulo={codigos.length ? `Terrenos: ${codigos.join(", ")}` : "Sem terreno ativo"} />
      <div className="grid">
        <Kpi rotulo="Situação" valor={<span style={{ fontSize: 22 }}>{vencidas.length ? "Com pendências" : "Em dia"}</span>} cor={vencidas.length ? "bad" : "ok"} />
        <Kpi rotulo="Em aberto" valor={brl(somar(abertas.map((c) => c.valor)))} detalhe={`${abertas.length} cobrança(s)`} />
        <Kpi rotulo="Vencido" valor={brl(somar(vencidas.map((c) => c.valor)))} cor={vencidas.length ? "bad" : undefined} />
        <Kpi rotulo="Aguardando conferência" valor={aguardando.length} />
      </div>
      <div className="gap" />
      <div className="card">
        <h2>Próximas cobranças</h2>
        {abertas.some(emRevisao) ? <Aviso tipo="warn">A administração está revisando cobranças deste mês. O valor pode mudar. Aguarde para pagar.</Aviso> : null}
        <div className="list">
          {abertas.slice().sort((a, b) => a.vencimento.localeCompare(b.vencimento)).slice(0, 6).map((c) => (
            <div className="item" key={c.id}>
              <span>
                <b>{rotulo(c.tipo)} · {mesCurto(c.competencias?.ref)}</b> · {c.codigo_terreno}
                <br /><span className="mute">vence em {dataBR(c.vencimento)}</span>
              </span>
              <span>{brl(c.valor)} <SituacaoCobranca situacao={c.situacao} vencimento={c.vencimento} revisao={emRevisao(c)} /></span>
            </div>
          ))}
          {abertas.length === 0 ? <p className="mute">Nenhuma cobrança em aberto. Obrigado!</p> : null}
        </div>
        <p style={{ marginTop: 8 }}>
          {somenteVer
            ? <><Link className="btn sm sec" href={`/portal/cobrancas?proprietario=${dono.id}`}>Ver cobranças</Link> <span className="mute">Visualização somente leitura</span></>
            : <Link className="btn sm sec" href="/portal/cobrancas">Ver minhas cobranças</Link>}
        </p>
      </div>
    </div>
  );
}

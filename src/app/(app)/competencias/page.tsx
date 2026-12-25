import Link from "next/link";
import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { createClient } from "@/lib/supabase/server";
import { Aviso, Cabecalho, Form, Kpi, Pill, Retorno, Tabela } from "@/components/ui";
import { brl, dataBR, hojeISO, mesAno, numero, primeiroMes, proximoMes, rotulo, somar } from "@/lib/formato";
import { ENDERECO_OFICIAL } from "@/lib/ambiente";
import { abrirCompetencia, fecharCompetencia, reabrirCompetencia } from "./actions";
import { AvisoGrupo } from "./AvisoGrupo";

type Comp = { id: string; ref: string; status: string; reaberta_em: string | null };
type Plano = { acao: "nova" | "manter" | "trocar" | "cancelar" | "cancelada_antes"; codigo: string; tipo: string; cobranca_id: string | null; situacao: string | null; valor_atual: string | null; valor_novo: string | null };
type Previa = {
  lot_id: string; codigo: string; tipo: string; valor: string | null; consumo: string | null; meses: number | null;
  vencimento: string; owner_ids: string[]; pendencia: string | null;
};

export default async function Competencias({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { perfil } = await exigirPapel(PAPEIS_EQUIPE);
  const { ok, erro } = await searchParams;
  const supabase = await createClient();
  const podeFechar = perfil.role === "admin" || perfil.role === "treasurer";

  const { data } = await supabase.from("competencias").select("id, ref, status, reaberta_em").order("ref", { ascending: false });
  const comps = (data ?? []) as unknown as Comp[];
  const aberta = comps.find((c) => c.status === "em_preparacao");
  const { data: cobr } = await supabase.from("cobrancas").select("competencia_id, valor, situacao").is("cancelada_em", null).limit(5000);
  const cobrancas = (cobr ?? []) as unknown as { competencia_id: string; valor: string; situacao: string }[];

  let previa: Previa[] = [];
  let falhaPrevia: string | null = null;
  const nomes = new Map<string, string>();
  let plano: Plano[] = [];
  const reaberta = !!aberta?.reaberta_em;
  if (aberta) {
    const r = await supabase.rpc("calcular_competencia", { p_comp: aberta.id });
    if (r.error) falhaPrevia = r.error.message;
    previa = (r.data ?? []) as unknown as Previa[];
    if (reaberta && !r.error) {
      const p = await supabase.rpc("plano_fechamento", { p_comp: aberta.id });
      if (p.error) falhaPrevia = p.error.message;
      plano = (p.data ?? []) as unknown as Plano[];
    }
    const { data: owners } = await supabase.from("owners").select("id, full_name");
    ((owners ?? []) as unknown as { id: string; full_name: string }[]).forEach((o) => nomes.set(o.id, o.full_name));
  }
  const pendencias = previa.filter((p) => p.valor === null && p.pendencia && !p.pendencia.startsWith("Leitura de referência"));
  const semTarifa = previa.some((p) => p.pendencia === "Sem tarifa de energia");
  const mudam = plano.filter((p) => p.acao !== "manter" && p.acao !== "cancelada_antes");
  const canceladasAntes = plano.filter((p) => p.acao === "cancelada_antes");
  const travam = mudam.filter((p) => p.situacao === "quitada" || p.situacao === "aguardando");
  const vaoCobrar = reaberta ? plano.filter((p) => p.acao !== "cancelar" && p.acao !== "cancelada_antes").map((p) => p.valor_novo) : previa.filter((p) => p.valor !== null).map((p) => p.valor);
  const total = somar(vaoCobrar);
  const ultimo = comps[0];
  // Último mês fechado que ainda não venceu: dá para avisar o grupo.
  const fechada = podeFechar && ultimo?.status === "fechada" ? ultimo : undefined;
  const { data: umaCobranca } = fechada
    ? await supabase.from("cobrancas").select("vencimento").eq("competencia_id", fechada.id).is("cancelada_em", null).gte("vencimento", hojeISO()).order("vencimento").limit(1).maybeSingle()
    : { data: null };
  const vencimento = (umaCobranca as { vencimento: string } | null)?.vencimento;
  const proxima = ultimo ? proximoMes(ultimo.ref) : primeiroMes(hojeISO());

  return (
    <div>
      <Cabecalho titulo="Fechamento do mês" subtitulo="Abrir a competência, conferir a prévia e gerar as cobranças" />
      <Retorno ok={ok} erro={erro} />

      {fechada && vencimento ? (
        <div className="card" style={{ marginBottom: 14 }}>
          <h2>Avisar os proprietários: {mesAno(fechada.ref)}</h2>
          <p className="mute">O sistema não manda aviso sozinho. Confira a mensagem e escolha o grupo no WhatsApp. Ela não leva nomes nem valores.</p>
          <AvisoGrupo key={fechada.id} mes={mesAno(fechada.ref).toLowerCase()} vencimento={dataBR(vencimento)} site={ENDERECO_OFICIAL} />
        </div>
      ) : null}

      {!aberta ? (
        <div className="card">
          <h2>Nenhuma competência em preparação</h2>
          {podeFechar ? (
            <Form action={abrirCompetencia} voltar="/competencias" rotulo="Abrir competência">
              <input type="month" name="mes" defaultValue={proxima.slice(0, 7)} required aria-label="Mês da competência" />
              <p className="mute">
                Mês da cobrança. Ele usa as leituras do mês anterior.{ultimo ? "" : " Confira o mês e o ano: depois de aberto, não dá para desfazer, e os próximos seguem em ordem."}
              </p>
            </Form>
          ) : (
            <p className="mute">O tesoureiro ou o administrador abre a próxima competência.</p>
          )}
        </div>
      ) : (
        <>
          <div className="grid">
            <Kpi rotulo="Competência" valor={<span style={{ fontSize: 20 }}>{mesAno(aberta.ref)}</span>} detalhe={<Pill situacao={reaberta ? "em_revisao" : "em_preparacao"} />} />
            <Kpi rotulo="Cobranças previstas" valor={vaoCobrar.length} detalhe={brl(total)} />
            <Kpi rotulo="Pendências" valor={pendencias.length} cor={pendencias.length ? "bad" : "ok"} detalhe="leituras ou proprietários faltando" />
          </div>
          <div className="gap" />
          {falhaPrevia ? <Aviso tipo="bad">{falhaPrevia}</Aviso> : null}
          {semTarifa ? (
            <Aviso tipo="warn">
              A energia aguarda a tarifa. <Link href="/valores" style={{ color: "var(--brand)", fontWeight: 600 }}>Informar a tarifa de energia</Link>
            </Aviso>
          ) : null}
          {reaberta ? (
            <div className="card" style={{ marginBottom: 14 }}>
              <h2>Mês reaberto: o que vai mudar</h2>
              <p className="mute">
                Corrija em <Link href="/leituras" style={{ color: "var(--brand)", fontWeight: 600 }}>Leituras</Link> ou em{" "}
                <Link href="/valores" style={{ color: "var(--brand)", fontWeight: 600 }}>Valores e tarifa</Link> e feche de novo. O que não mudou fica
                como está, inclusive o que já foi pago. Até fechar, o proprietário vê “em revisão” e não informa pagamento.
              </p>
              {travam.length ? (
                <Aviso tipo="bad">
                  Antes de fechar, em <Link href="/pagamentos" style={{ fontWeight: 600 }}>Pagamentos</Link>, desfaça ou rejeite:{" "}
                  {travam.map((p) => `${p.codigo} ${rotulo(p.tipo).toLowerCase()} (${rotulo(p.situacao!).toLowerCase()})`).join(", ")}.
                </Aviso>
              ) : null}
              <Tabela
                colunas={[{ titulo: "Cobrança" }, { titulo: "Antes", direita: true }, { titulo: "Depois", direita: true }]}
                linhas={mudam.map((p) => [
                  <span key="c"><b>{p.codigo}</b><br />{rotulo(p.tipo)}</span>, p.valor_atual === null ? "—" : brl(p.valor_atual),
                  p.acao === "cancelar" ? "será cancelada" : p.acao === "trocar" && p.valor_atual === p.valor_novo ? `${brl(p.valor_novo)} (muda responsável ou vencimento)` : brl(p.valor_novo),
                ])}
                vazio="Nenhuma cobrança muda por enquanto."
              />
            </div>
          ) : null}
          <Tabela
            colunas={[
              { titulo: "Terreno" },
              { titulo: "Item" },
              { titulo: "Consumo", direita: true, ocultarNoCelular: true },
              { titulo: "Meses", ocultarNoCelular: true },
              { titulo: "Valor", direita: true },
              { titulo: "Responsável" },
              { titulo: "Vence", ocultarNoCelular: true },
            ]}
            linhas={previa.map((p) => [
              <b key="c">{p.codigo}</b>,
              rotulo(p.tipo),
              p.consumo === null ? "—" : `${numero(p.consumo)} ${p.tipo === "agua" ? "L" : "kWh"}`,
              p.meses ?? "—",
              p.valor !== null ? brl(p.valor) : <span key="p" style={{ color: "var(--warn)" }}>{p.pendencia}</span>,
              p.owner_ids.length ? p.owner_ids.map((i) => nomes.get(i) ?? "—").join(", ") : <span key="s" className="mute">—</span>,
              dataBR(p.vencimento),
            ])}
            vazio="Sem itens para cobrar nesta competência."
          />
          <p className="mute" style={{ marginTop: 6 }}>
            Mensalidade: responsável é quem era proprietário no fim do mês anterior. Água e energia: proprietário vigente na data do
            fechamento. Falta de leitura deixa o item pendente; na leitura seguinte o consumo acumulado é cobrado de uma vez.
          </p>
          {podeFechar ? (
            <div className="card" style={{ marginTop: 14 }}>
              <h2>Fechar {mesAno(aberta.ref)}</h2>
              <Form action={fecharCompetencia} voltar="/competencias" rotulo="Fechar e gerar cobranças">
                <input type="hidden" name="competencia" value={aberta.id} />
                {canceladasAntes.length ? (
                  <div style={{ fontSize: 13 }}>
                    <p className="mute">Canceladas uma a uma continuam canceladas.{perfil.role === "admin" ? " Marque só se quiser cobrar de novo:" : ""}</p>
                    {canceladasAntes.map((p) => perfil.role === "admin" ? (
                      <label key={p.cobranca_id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <input type="checkbox" style={{ width: 20, height: 20, flex: "none" }} name="refazer" value={p.cobranca_id!} /> {p.codigo} {rotulo(p.tipo).toLowerCase()} · {brl(p.valor_novo)}
                      </label>
                    ) : <span key={p.cobranca_id}>{p.codigo} {rotulo(p.tipo).toLowerCase()} · </span>)}
                  </div>
                ) : null}
                {pendencias.length ? (
                  <label style={{ fontSize: 13 }}>
                    <input type="checkbox" name="aceitar" /> Fechar mesmo com {pendencias.length} pendência(s)
                  </label>
                ) : null}
              </Form>
              <p className="mute">Depois de fechado, o administrador ainda pode reabrir o mês, enquanto ele for o último, ou cancelar uma cobrança em Cobranças.</p>
            </div>
          ) : null}
        </>
      )}

      {perfil.role === "admin" && ultimo?.status === "fechada" ? (
        <>
          <div className="gap" />
          <div className="card">
            <h2>Corrigir {mesAno(ultimo.ref)}</h2>
            <p className="mute">
              Achou erro em leitura, valor ou tarifa? Reabra o mês, corrija e feche de novo. Leituras e pagamentos permanecem, e só a cobrança
              que mudar é refeita. Depois de abrir o mês seguinte, este não reabre mais.
            </p>
            <Form action={reabrirCompetencia} voltar="/competencias" rotulo="Reabrir o mês" variante="sec">
              <input type="hidden" name="competencia" value={ultimo.id} />
              <input name="justificativa" required maxLength={300} placeholder="Justificativa (obrigatória)" aria-label="Justificativa da reabertura" />
            </Form>
            <p className="mute">Para tirar só uma ou algumas cobranças, use <Link href="/cobrancas" style={{ color: "var(--brand)", fontWeight: 600 }}>Cobranças</Link>.</p>
          </div>
        </>
      ) : null}

      <div className="gap" />
      <div className="card">
        <h2>Competências</h2>
        <Tabela
          colunas={[{ titulo: "Mês" }, { titulo: "Situação" }, { titulo: "Cobranças", direita: true }, { titulo: "Cobrado", direita: true }, { titulo: "Quitado", direita: true }]}
          linhas={comps.map((c) => {
            const lista = cobrancas.filter((x) => x.competencia_id === c.id);
            return [
              mesAno(c.ref),
              <Pill key="s" situacao={c.status === "em_preparacao" && c.reaberta_em ? "em_revisao" : c.status} />,
              lista.length,
              brl(somar(lista.map((x) => x.valor))),
              brl(somar(lista.filter((x) => x.situacao === "quitada").map((x) => x.valor))),
            ];
          })}
          vazio="Nenhuma competência."
        />
      </div>
    </div>
  );
}

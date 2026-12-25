import Link from "next/link";
import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { createClient } from "@/lib/supabase/server";
import { Aviso, Cabecalho, Form, Kpi, Pill, Retorno, Tabela } from "@/components/ui";
import { brl, dataBR, hojeISO, mesAno, numero, primeiroMes, proximoMes, rotulo, somar } from "@/lib/formato";
import { ENDERECO_OFICIAL } from "@/lib/ambiente";
import { abrirCompetencia, fecharCompetencia } from "./actions";
import { AvisoGrupo } from "./AvisoGrupo";

type Comp = { id: string; ref: string; status: string };
type Previa = {
  lot_id: string; codigo: string; tipo: string; valor: string | null; consumo: string | null; meses: number | null;
  vencimento: string; owner_ids: string[]; pendencia: string | null;
};

export default async function Competencias({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { perfil } = await exigirPapel(PAPEIS_EQUIPE);
  const { ok, erro } = await searchParams;
  const supabase = await createClient();
  const podeFechar = perfil.role === "admin" || perfil.role === "treasurer";

  const { data } = await supabase.from("competencias").select("id, ref, status").order("ref", { ascending: false });
  const comps = (data ?? []) as unknown as Comp[];
  const aberta = comps.find((c) => c.status === "em_preparacao");
  const { data: cobr } = await supabase.from("cobrancas").select("competencia_id, valor, situacao").limit(5000);
  const cobrancas = (cobr ?? []) as unknown as { competencia_id: string; valor: string; situacao: string }[];

  let previa: Previa[] = [];
  let falhaPrevia: string | null = null;
  const nomes = new Map<string, string>();
  if (aberta) {
    const r = await supabase.rpc("calcular_competencia", { p_comp: aberta.id });
    if (r.error) falhaPrevia = r.error.message;
    previa = (r.data ?? []) as unknown as Previa[];
    const { data: owners } = await supabase.from("owners").select("id, full_name");
    ((owners ?? []) as unknown as { id: string; full_name: string }[]).forEach((o) => nomes.set(o.id, o.full_name));
  }
  const pendencias = previa.filter((p) => p.valor === null && p.pendencia && !p.pendencia.startsWith("Leitura de referência"));
  const semTarifa = previa.some((p) => p.pendencia === "Sem tarifa de energia");
  const total = somar(previa.map((p) => p.valor));
  const ultimo = comps[0];
  // Último mês fechado que ainda não venceu: dá para avisar o grupo.
  const fechada = podeFechar ? comps.find((c) => c.status === "fechada") : undefined;
  const { data: umaCobranca } = fechada
    ? await supabase.from("cobrancas").select("vencimento").eq("competencia_id", fechada.id).gte("vencimento", hojeISO()).order("vencimento").limit(1).maybeSingle()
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
            <Kpi rotulo="Competência" valor={<span style={{ fontSize: 20 }}>{mesAno(aberta.ref)}</span>} detalhe={<Pill situacao="em_preparacao" />} />
            <Kpi rotulo="Cobranças previstas" valor={previa.filter((p) => p.valor !== null).length} detalhe={brl(total)} />
            <Kpi rotulo="Pendências" valor={pendencias.length} cor={pendencias.length ? "bad" : "ok"} detalhe="leituras ou proprietários faltando" />
          </div>
          <div className="gap" />
          {falhaPrevia ? <Aviso tipo="bad">{falhaPrevia}</Aviso> : null}
          {semTarifa ? (
            <Aviso tipo="warn">
              A energia aguarda a tarifa. <Link href="/valores" style={{ color: "var(--brand)", fontWeight: 600 }}>Informar a tarifa de energia</Link>
            </Aviso>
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
                {pendencias.length ? (
                  <label style={{ fontSize: 13 }}>
                    <input type="checkbox" name="aceitar" /> Fechar mesmo com {pendencias.length} pendência(s)
                  </label>
                ) : null}
              </Form>
              <p className="mute">Depois de fechada, a competência não muda. Correções viram ajuste feito pelo administrador.</p>
            </div>
          ) : null}
        </>
      )}

      <div className="gap" />
      <div className="card">
        <h2>Competências</h2>
        <Tabela
          colunas={[{ titulo: "Mês" }, { titulo: "Situação" }, { titulo: "Cobranças", direita: true }, { titulo: "Cobrado", direita: true }, { titulo: "Quitado", direita: true }]}
          linhas={comps.map((c) => {
            const lista = cobrancas.filter((x) => x.competencia_id === c.id);
            return [
              mesAno(c.ref),
              <Pill key="s" situacao={c.status} />,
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

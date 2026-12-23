import Link from "next/link";
import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { createClient } from "@/lib/supabase/server";
import { Aviso, Cabecalho, Form, Pill, Retorno, Tabela } from "@/components/ui";
import { hojeISO, mesCurto, rotulo } from "@/lib/formato";
import { combinaBusca, compararCodigos, letraDoCodigo } from "@/lib/terrenos";
import { cadastrarTerreno } from "./actions";

type Linha = {
  id: string;
  code: string;
  active: boolean;
  lot_owners: { valid_from: string; valid_to: string | null; owners: { full_name: string } | null }[];
  lot_contribuinte: { comp_inicio: string; comp_fim: string | null }[];
  meters: { tipo: string; active: boolean }[];
};

export default async function Terrenos({ searchParams }: { searchParams: Promise<{ q?: string; letra?: string; ver?: string; ok?: string; erro?: string }> }) {
  const { perfil } = await exigirPapel(PAPEIS_EQUIPE);
  const p = await searchParams;
  const [q, letra, ver] = [p.q, p.letra, p.ver].map((v) => (typeof v === "string" ? v : ""));
  const { ok, erro } = p;
  const supabase = await createClient();
  const pendentes = await supabase.rpc("contribuintes_da_planilha");
  const semMes = new Set((pendentes.data ?? []) as string[]);
  const { data, error } = await supabase
    .from("lots")
    .select("id, code, active, lot_owners(valid_from, valid_to, owners(full_name)), lot_contribuinte(comp_inicio, comp_fim), meters(tipo, active)")
    .order("code");
  const terrenos = ((data ?? []) as unknown as Linha[]).sort((a, b) => compararCodigos(a.code, b.code));
  const mes = hojeISO().slice(0, 7) + "-01";
  const atuais = (t: Linha) => t.lot_owners.filter((o) => !o.valid_to || o.valid_to >= hojeISO());
  const contribuinte = (t: Linha) => t.lot_contribuinte.some((c) => c.comp_inicio <= mes && (!c.comp_fim || c.comp_fim >= mes));
  const futuro = (t: Linha) => t.lot_contribuinte.filter((c) => c.comp_inicio > mes).map((c) => c.comp_inicio).sort()[0];
  const semDono = terrenos.filter((t) => atuais(t).length === 0).length;
  const contribSemDono = terrenos.filter((t) => contribuinte(t) && atuais(t).length === 0).length;
  const tem = (t: Linha, tipo: string) => t.meters.some((m) => m.active && m.tipo === tipo);
  const VER: [string, string, (t: Linha) => boolean][] = [
    ["agua", "Com água", (t) => tem(t, "agua")],
    ["luz", "Com luz", (t) => tem(t, "energia")],
    ["contribuinte", "Contribuintes", (t) => contribuinte(t) || Boolean(futuro(t))],
    ["sem-mes", "Contribuintes sem o mês", (t) => semMes.has(t.id)],
    ["nao-contribuinte", "Não contribuintes", (t) => !contribuinte(t) && !futuro(t) && !semMes.has(t.id)],
    ["sem-dono", "Sem proprietário", (t) => atuais(t).length === 0],
  ];
  const letras = [...new Set(terrenos.map((t) => letraDoCodigo(t.code)))].filter(Boolean);
  const criterio = VER.find(([v]) => v === ver)?.[2];
  const filtrando = Boolean(q.trim() || letra || criterio);
  const lista = terrenos.filter(
    (t) =>
      combinaBusca(q, t.code, atuais(t).map((o) => o.owners?.full_name ?? "")) &&
      (!letra || letraDoCodigo(t.code) === (letra === "sem" ? "" : letra)) &&
      (!criterio || criterio(t)),
  );
  const podeEditar = perfil.role === "admin";

  return (
    <div>
      <Cabecalho titulo="Terrenos" subtitulo={`${terrenos.length} terrenos · ${semDono} sem proprietário`} />
      <Retorno ok={ok} erro={erro} />
      {error ? <Aviso tipo="bad">Não foi possível carregar os terrenos.</Aviso> : null}
      {semMes.size > 0 ? (
        <Aviso tipo="warn">
          <b>{semMes.size} terreno(s) vieram como contribuintes na planilha, mas falta o primeiro mês de mensalidade.</b> Sem o mês, eles não são cobrados.
          {podeEditar ? <><br /><Link href="/terrenos/contribuintes" className="btn sm" style={{ marginTop: 8 }}>Informar o mês</Link></> : null}
        </Aviso>
      ) : null}
      {contribSemDono > 0 ? (
        <Aviso tipo="warn">
          {contribSemDono} terreno(s) contribuinte(s) estão sem proprietário e ficam fora da cobrança até serem vinculados.
        </Aviso>
      ) : null}
      <form method="get" className="tools">
        <input name="q" defaultValue={q} placeholder="Lote ou nome" aria-label="Buscar por lote ou nome" />
        {letras.length ? (
          <select name="letra" defaultValue={letra} aria-label="Letra do lote">
            <option value="">Todas as letras</option>
            {letras.map((l) => <option key={l} value={l}>Letra {l}</option>)}
            <option value="sem">Sem letra</option>
          </select>
        ) : null}
        <select name="ver" defaultValue={ver} aria-label="Mostrar">
          <option value="">Todos os terrenos</option>
          {VER.map(([v, nome]) => <option key={v} value={v}>{nome}</option>)}
        </select>
        <button type="submit" className="btn sm">Filtrar</button>
        {filtrando ? <Link href="/terrenos" className="btn sm sec" style={{ alignSelf: "center" }}>Limpar</Link> : null}
      </form>
      {filtrando ? <p className="mute" role="status">{lista.length} de {terrenos.length} terrenos</p> : null}
      <Tabela
        colunas={[
          { titulo: "Terreno" },
          { titulo: "Proprietário(s)" },
          { titulo: "Contribuinte" },
          { titulo: "Medidores", ocultarNoCelular: true },
          { titulo: "Situação", ocultarNoCelular: true },
          { titulo: "" },
        ]}
        linhas={lista.map((t) => [
          <b key="c">{t.code}</b>,
          atuais(t).length ? atuais(t).map((o) => o.owners?.full_name ?? "—").join(", ") : <span key="s" className="mute">sem proprietário</span>,
          contribuinte(t) ? <span key="k" className="pill ok">Sim</span>
            : futuro(t) ? <span key="k" className="pill ok">Desde {mesCurto(futuro(t))}</span>
            : semMes.has(t.id) ? <span key="k" className="pill warn">Sim, falta o mês</span>
            : <span key="k" className="mute">não</span>,
          t.meters.filter((m) => m.active).map((m) => rotulo(m.tipo)).join(", ") || "—",
          <Pill key="a" situacao={t.active ? "ativo" : "inativo"} />,
          <Link key="d" className="btn sm sec" href={`/terrenos/${t.id}`}>
            {podeEditar ? "Gerenciar" : "Ver"}
          </Link>,
        ])}
        vazio={filtrando ? "Nenhum terreno encontrado com esse filtro." : "Nenhum terreno cadastrado."}
      />
      {podeEditar ? (
        <>
          <div className="gap" />
          <div className="card">
            <h2>Contribuintes</h2>
            <Link href="/terrenos/contribuintes" className="btn sec">Marcar vários de uma vez</Link>
          </div>
          <div className="gap" />
          <div className="card">
            <h2>Cadastrar terreno</h2>
            <Form action={cadastrarTerreno} voltar="/terrenos" rotulo="Cadastrar">
              <input name="codigo" placeholder="Código (ex.: Q1-L05)" required aria-label="Código do terreno" />
              <input name="descricao" placeholder="Descrição (opcional)" aria-label="Descrição" />
            </Form>
          </div>
        </>
      ) : null}
    </div>
  );
}

import Link from "next/link";
import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { createClient } from "@/lib/supabase/server";
import { Aviso, Cabecalho, Form, Pill, Retorno, Tabela } from "@/components/ui";
import { hojeISO, rotulo } from "@/lib/formato";
import { cadastrarTerreno } from "./actions";

type Linha = {
  id: string;
  code: string;
  active: boolean;
  lot_owners: { valid_from: string; valid_to: string | null; owners: { full_name: string } | null }[];
  lot_contribuinte: { comp_inicio: string; comp_fim: string | null }[];
  meters: { tipo: string; active: boolean }[];
};

export default async function Terrenos({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { perfil } = await exigirPapel(PAPEIS_EQUIPE);
  const { ok, erro } = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("lots")
    .select("id, code, active, lot_owners(valid_from, valid_to, owners(full_name)), lot_contribuinte(comp_inicio, comp_fim), meters(tipo, active)")
    .order("code");
  const terrenos = (data ?? []) as unknown as Linha[];
  const mes = hojeISO().slice(0, 7) + "-01";
  const atuais = (t: Linha) => t.lot_owners.filter((o) => !o.valid_to || o.valid_to >= hojeISO());
  const contribuinte = (t: Linha) => t.lot_contribuinte.some((c) => c.comp_inicio <= mes && (!c.comp_fim || c.comp_fim >= mes));
  const semDono = terrenos.filter((t) => atuais(t).length === 0).length;
  const contribSemDono = terrenos.filter((t) => contribuinte(t) && atuais(t).length === 0).length;
  const podeEditar = perfil.role === "admin";

  return (
    <div>
      <Cabecalho titulo="Terrenos" subtitulo={`${terrenos.length} terrenos · ${semDono} sem proprietário`} />
      <Retorno ok={ok} erro={erro} />
      {error ? <Aviso tipo="bad">Não foi possível carregar os terrenos.</Aviso> : null}
      {contribSemDono > 0 ? (
        <Aviso tipo="warn">
          {contribSemDono} terreno(s) contribuinte(s) estão sem proprietário e ficam fora da cobrança até serem vinculados.
        </Aviso>
      ) : null}
      <Tabela
        colunas={[
          { titulo: "Terreno" },
          { titulo: "Proprietário(s)" },
          { titulo: "Contribuinte" },
          { titulo: "Medidores", ocultarNoCelular: true },
          { titulo: "Situação", ocultarNoCelular: true },
          { titulo: "" },
        ]}
        linhas={terrenos.map((t) => [
          <b key="c">{t.code}</b>,
          atuais(t).length ? atuais(t).map((o) => o.owners?.full_name ?? "—").join(", ") : <span key="s" className="mute">sem proprietário</span>,
          contribuinte(t) ? <Pill key="k" situacao="ativo" /> : <span key="k" className="mute">não</span>,
          t.meters.filter((m) => m.active).map((m) => rotulo(m.tipo)).join(", ") || "—",
          <Pill key="a" situacao={t.active ? "ativo" : "inativo"} />,
          <Link key="d" className="btn sm sec" href={`/terrenos/${t.id}`}>
            {podeEditar ? "Gerenciar" : "Ver"}
          </Link>,
        ])}
        vazio="Nenhum terreno cadastrado."
      />
      {podeEditar ? (
        <>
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

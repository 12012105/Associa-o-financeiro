import Link from "next/link";
import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { createClient } from "@/lib/supabase/server";
import { Aviso, Cabecalho, Form, Pill, Retorno, Tabela } from "@/components/ui";
import { telefoneBR } from "@/lib/formato";
import { cadastrarProprietario, alterarAcesso } from "./actions";

type Dono = {
  id: string; full_name: string; active: boolean; portal_status: string; profile_id: string | null;
  owner_contacts: { email: string | null; phone: string | null } | null;
  lot_owners: { valid_to: string | null; lots: { code: string } | null }[];
};

export default async function Proprietarios({ searchParams }: { searchParams: Promise<{ q?: string; ok?: string; erro?: string }> }) {
  const { perfil } = await exigirPapel(PAPEIS_EQUIPE);
  const { q = "", ok, erro } = await searchParams;
  const supabase = await createClient();
  let consulta = supabase
    .from("owners")
    .select("id, full_name, active, portal_status, profile_id, owner_contacts(email, phone), lot_owners(valid_to, lots(code))")
    .order("full_name");
  if (q) consulta = consulta.ilike("full_name", `%${q}%`);
  const { data, error } = await consulta;
  const rapidos = new Map((perfil.role === "auditor" ? [] : ((await supabase.rpc("situacao_acesso_rapido")).data ?? []) as { owner_id: string; travado: boolean }[]).map((x) => [x.owner_id, x.travado]));
  const donos = (data ?? []) as unknown as Dono[];
  const verContatos = perfil.role === "admin" || perfil.role === "treasurer";
  const admin = perfil.role === "admin";

  return (
    <div>
      <Cabecalho titulo="Proprietários" subtitulo={`${donos.length} cadastrado(s). CPF só aparece como final, nunca completo.`} />
      <Retorno ok={ok} erro={erro} />
      {error ? <Aviso tipo="bad">Não foi possível carregar os proprietários.</Aviso> : null}
      <form method="get" className="tools">
        <input name="q" defaultValue={q} placeholder="Buscar por nome" aria-label="Buscar por nome" />
        <button type="submit" className="btn sm">Buscar</button>
      </form>
      <Tabela
        colunas={[
          { titulo: "Nome" },
          { titulo: "Terrenos" },
          ...(verContatos ? [{ titulo: "Contato", ocultarNoCelular: true }] : []),
          { titulo: "Portal" },
          ...(admin ? [{ titulo: "" }] : []),
        ]}
        linhas={donos.map((d) => [
          <span key="n"><b>{d.full_name}</b>{admin ? <><br /><Link href={`/proprietarios/${d.id}`} style={{ color: "var(--brand)", fontSize: 13 }}>Dados e acesso rápido</Link></> : null}</span>,
          d.lot_owners.filter((l) => !l.valid_to).map((l) => l.lots?.code).filter(Boolean).join(", ") || <span key="s" className="mute">nenhum</span>,
          ...(verContatos ? [<span key="c" className="mute">{[d.owner_contacts?.email, telefoneBR(d.owner_contacts?.phone)].filter(Boolean).join(" · ") || "—"}</span>] : []),
          <span key="p">
            <Pill situacao={d.portal_status} />
            {!d.profile_id && d.portal_status === "liberado" ? <><br /><span className="mute">sem usuário vinculado</span></> : null}
            {rapidos.has(d.id) ? <><br /><span className="mute">{rapidos.get(d.id) ? "acesso rápido travado" : "acesso rápido"}</span></> : null}
          </span>,
          ...(admin
            ? [
                <Form key="a" action={alterarAcesso} voltar="/proprietarios" rotulo={d.portal_status === "bloqueado" ? "Liberar" : "Bloquear"} variante={d.portal_status === "bloqueado" ? "sec" : "bad"} pequeno>
                  <input type="hidden" name="owner" value={d.id} />
                  <input type="hidden" name="status" value={d.portal_status === "bloqueado" ? "liberado" : "bloqueado"} />
                  <input name="justificativa" placeholder="Justificativa" required aria-label="Justificativa" />
                </Form>,
              ]
            : []),
        ])}
        vazio="Nenhum proprietário encontrado."
      />
      {admin ? (
        <>
          <div className="gap" />
          <div className="card">
            <h2>Cadastrar proprietário</h2>
            <Form action={cadastrarProprietario} voltar="/proprietarios" rotulo="Cadastrar">
              <input name="nome" placeholder="Nome completo" required aria-label="Nome completo" />
              <input name="email" type="email" placeholder="E-mail (opcional)" aria-label="E-mail" />
              <input name="telefone" placeholder="Telefone (opcional)" aria-label="Telefone" />
            </Form>
            <p className="mute">O CPF é informado pelo próprio proprietário no cadastro público e guardado apenas de forma criptografada.</p>
          </div>
        </>
      ) : null}
    </div>
  );
}

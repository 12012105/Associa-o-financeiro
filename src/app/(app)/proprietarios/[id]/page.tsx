import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirPapel } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { Cabecalho, Pill, Retorno } from "@/components/ui";
import { dataHoraBR, telefoneBR } from "@/lib/formato";
import { corrigirProprietario } from "../actions";
import { AcessoRapido } from "./AcessoRapido";

type Dono = {
  id: string; full_name: string; portal_status: string; profile_id: string | null;
  owner_contacts: { email: string | null; phone: string | null } | null;
  lot_owners: { valid_to: string | null; lots: { id: string; code: string; active: boolean } | null }[];
};

export default async function CorrigirProprietario({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; erro?: string }>;
}) {
  await exigirPapel(["admin"]);
  const { id } = await params;
  const { ok, erro } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase
    .from("owners")
    .select("id, full_name, portal_status, profile_id, owner_contacts(email, phone), lot_owners(valid_to, lots(id, code, active))")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const d = data as unknown as Dono;
  const terrenos = d.lot_owners.filter((l) => !l.valid_to && l.lots);

  const r = await supabase.rpc("situacao_acesso_rapido");
  const rapido = ((r.data ?? []) as { owner_id: string; travado: boolean; ultimo_em: string | null }[]).find((x) => x.owner_id === d.id);

  return (
    <div>
      <Cabecalho titulo={d.full_name} subtitulo="Dados, contatos e acesso rápido" acao={<Link href="/proprietarios" className="btn sec sm">Voltar</Link>} />
      <Retorno ok={ok} erro={erro} />
      <div className="card">
        <p className="mute">
          Portal: <Pill situacao={d.portal_status} /> · Terrenos:{" "}
          {terrenos.length
            ? terrenos.map((l, i) => <span key={l.lots!.id}>{i ? ", " : ""}<Link href={`/terrenos/${l.lots!.id}`} style={{ color: "var(--brand)" }}>{l.lots!.code}</Link></span>)
            : "nenhum"}
        </p>
        <form action={corrigirProprietario}>
          <input type="hidden" name="voltar" value={`/proprietarios/${d.id}`} />
          <input type="hidden" name="owner" value={d.id} />
          <div className="form-grid">
            <div>
              <label htmlFor="nome">Nome completo</label>
              <input id="nome" name="nome" defaultValue={d.full_name} required maxLength={120} autoComplete="off" />
            </div>
            <div>
              <label htmlFor="email">E-mail de contato</label>
              <input id="email" name="email" type="email" defaultValue={d.owner_contacts?.email ?? ""} maxLength={254} autoComplete="off" />
            </div>
            <div>
              <label htmlFor="telefone">Telefone com DDD</label>
              <input id="telefone" name="telefone" type="tel" defaultValue={telefoneBR(d.owner_contacts?.phone)} maxLength={20} autoComplete="off" />
            </div>
            <div>
              <label htmlFor="justificativa">Justificativa</label>
              <input id="justificativa" name="justificativa" placeholder="Obrigatória" required autoComplete="off" />
            </div>
          </div>
          <BotaoEnviar>Salvar correção</BotaoEnviar>
        </form>
      </div>
      <div className="gap" />
      <div className="note warn">
        Use só para corrigir os dados da mesma pessoa. Se o terreno foi vendido, abra o terreno e use a troca de proprietário.
        O e-mail daqui é o de contato: o e-mail de entrada no portal não muda.
      </div>
      <div className="gap" />
      <AcessoRapido
        owner={d.id}
        nome={d.full_name}
        lotes={terrenos.filter((l) => l.lots!.active).map((l) => l.lots!.code)}
        situacao={rapido ? (rapido.travado ? "travado" : "ativo") : d.profile_id ? "normal" : "sem"}
        ultimo={rapido?.ultimo_em ? dataHoraBR(rapido.ultimo_em) : null}
      />
    </div>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { DESCRICAO_PAPEL, ROTULO_PAPEL } from "@/lib/papeis";
import { AvisoPrevia, Cabecalho, Kpi } from "@/components/ui";
import {
  cobrancas,
  pagamentos,
  proprietarios,
  solicitacoes,
  somar,
  totaisPorMes,
} from "@/lib/demo/dados";
import { brl } from "@/lib/demo/formato";

export default async function Painel({
  searchParams,
}: {
  searchParams: Promise<{ aviso?: string }>;
}) {
  const { perfil } = await exigirUsuario();
  const { aviso } = await searchParams;
  if (perfil.role === "leitor") redirect("/leituras");
  const supabase = await createClient();

  // Dados REAIS da Etapa 1 (somente leitura, respeitando as regras do banco).
  const [totalUsuarios, usuariosAtivos] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("active", true),
  ]);
  const veAuditoria = perfil.role === "admin" || perfil.role === "auditor";
  const totalAuditoria = veAuditoria
    ? await supabase.from("audit_log").select("id", { count: "exact", head: true })
    : null;

  const meses = totaisPorMes();
  const maximo = Math.max(...meses.flatMap((m) => [m.pago, m.aberto]), 1);
  const emAberto = somar(cobrancas.filter((c) => c.situacao !== "paga").map((c) => c.valor));
  const vencido = somar(cobrancas.filter((c) => c.situacao === "vencida").map((c) => c.valor));
  const inadimplentes = new Set(
    cobrancas.filter((c) => c.situacao === "vencida").map((c) => c.proprietarioId),
  ).size;
  const pendentes = solicitacoes.filter((s) => s.situacao === "pendente").length;
  const pagosDezembro = pagamentos.filter((p) => p.referencia.startsWith("Dezembro"));

  return (
    <div>
      {aviso === "sem-permissao" ? (
        <div className="note warn" role="alert" style={{ marginBottom: 12 }}>
          Você não tem permissão para acessar essa página.
        </div>
      ) : null}

      <Cabecalho
        titulo={`Olá, ${perfil.full_name || perfil.email}`}
        subtitulo={`Seu perfil: ${ROTULO_PAPEL[perfil.role]}. ${DESCRICAO_PAPEL[perfil.role]}`}
      />

      <div className="card">
        <h2>Dados reais do sistema (Etapa 1)</h2>
        <div className="grid">
          <Kpi
            rotulo="Usuários visíveis para você"
            valor={totalUsuarios.count ?? "—"}
            detalhe={`${usuariosAtivos.count ?? "—"} ativos`}
          />
          {totalAuditoria ? (
            <Kpi rotulo="Registros de auditoria" valor={totalAuditoria.count ?? "—"} detalhe="imutáveis" />
          ) : null}
        </div>
        <p className="mute" style={{ marginTop: 8 }}>
          Leitura direta do banco, com as permissões do seu perfil. Nenhuma gravação é feita nesta tela.
        </p>
      </div>

      <div className="gap" />
      <AvisoPrevia>Os indicadores abaixo são de exemplo (dezembro de 2026).</AvisoPrevia>
      <div className="grid">
        <Kpi rotulo="Arrecadado em dezembro" valor={brl(meses[2]?.pago ?? 0)} detalhe={`${pagosDezembro.length} pagamentos`} />
        <Kpi rotulo="Em aberto (total)" valor={brl(emAberto)} detalhe={`${cobrancas.filter((c) => c.situacao !== "paga").length} cobranças`} />
        <Kpi rotulo="Vencido" valor={brl(vencido)} cor="bad" detalhe={`${inadimplentes} proprietários inadimplentes`} />
        <Kpi
          rotulo="Solicitações pendentes"
          valor={pendentes}
          detalhe={<Link href="/solicitacoes" style={{ color: "var(--brand)" }}>Analisar agora</Link>}
        />
      </div>
      <div className="gap" />
      <div className="grid2">
        <div className="card">
          <h2>Arrecadado e em aberto por mês</h2>
          <div className="bars" role="img" aria-label="Gráfico de arrecadado e em aberto por mês">
            {meses.map((m) => (
              <div className="b" key={m.nome}>
                <div className="pares">
                  <div className="col" style={{ height: `${Math.round((m.pago / maximo) * 100)}%` }} />
                  <div className="col o" style={{ height: `${Math.round((m.aberto / maximo) * 100)}%` }} />
                </div>
                <span>{m.nome}</span>
              </div>
            ))}
          </div>
          <p className="mute">Azul: pago · Laranja: em aberto</p>
        </div>
        <div className="card">
          <h2>Precisa de atenção</h2>
          <div className="list">
            <div className="item">
              <span>{pendentes} solicitações de acesso aguardando análise</span>
              <Link className="btn sm sec" href="/solicitacoes">Abrir</Link>
            </div>
            <div className="item">
              <span>{inadimplentes} proprietários com cobrança vencida</span>
              <Link className="btn sm sec" href="/cobrancas">Ver</Link>
            </div>
            <div className="item">
              <span>{proprietarios.filter((p) => p.situacao === "bloqueado").length} acesso ao portal bloqueado</span>
              <Link className="btn sm sec" href="/proprietarios">Ver</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

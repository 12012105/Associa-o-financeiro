import { Aviso, Cabecalho, Tabela } from "@/components/ui";
import { SeletorProprietario } from "@/components/SeletorProprietario";
import { cobrancasDoDono, donoDoPortal, emRevisao } from "@/lib/portal";
import { brl, hojeISO, somar } from "@/lib/formato";

export default async function PortalSituacao({ searchParams }: { searchParams: Promise<{ proprietario?: string }> }) {
  const { proprietario } = await searchParams;
  const { dono, opcoes, somenteVer, supabase } = await donoDoPortal(proprietario);
  if (!dono) return <Aviso tipo="warn">Nenhum proprietário para exibir.</Aviso>;
  const todas = await cobrancasDoDono(supabase, dono.id);
  const hoje = hojeISO();
  const codigos = [...new Set(todas.map((c) => c.codigo_terreno))].sort();
  return (
    <div>
      {somenteVer ? <SeletorProprietario opcoes={opcoes} atualId={dono.id} caminho="/portal/situacao" /> : null}
      <Cabecalho titulo="Situação por terreno" subtitulo="Resumo das cobranças de cada terreno ligado ao seu cadastro." />
      <Tabela
        colunas={[{ titulo: "Terreno" }, { titulo: "Em aberto", direita: true }, { titulo: "Vencido", direita: true }, { titulo: "Quitado", direita: true, ocultarNoCelular: true }, { titulo: "Situação" }]}
        linhas={codigos.map((cod) => {
          const l = todas.filter((c) => c.codigo_terreno === cod);
          const venc = l.filter((c) => c.situacao === "aberta" && !emRevisao(c) && c.vencimento < hoje);
          return [<b key="c">{cod}</b>, brl(somar(l.filter((c) => c.situacao !== "quitada").map((c) => c.valor))), brl(somar(venc.map((c) => c.valor))),
            brl(somar(l.filter((c) => c.situacao === "quitada").map((c) => c.valor))), <span key="s" className={`pill ${venc.length ? "bad" : "ok"}`}>{venc.length ? "Com atraso" : "Em dia"}</span>];
        })}
        vazio="Nenhum terreno com cobranças."
      />
    </div>
  );
}

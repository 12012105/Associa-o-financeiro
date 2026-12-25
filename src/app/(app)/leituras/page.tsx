import Link from "next/link";
import { exigirPapel } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Aviso, Cabecalho, Pill, Retorno } from "@/components/ui";
import { dataHoraBR, mesAno, numero } from "@/lib/formato";
import { salvarLeituras } from "./actions";

type Linha = {
  meter_id: string;
  codigo: string;
  tipo: "agua" | "energia";
  identificacao: string | null;
  anterior: string | null;
  anterior_ref: string | null;
  atual: string | null;
  lida_em: string | null;
};

function mesAnterior(ref: string): string {
  const [a, m] = ref.split("-").map(Number);
  return new Date(Date.UTC(a, m - 2, 1)).toISOString().slice(0, 10);
}

export default async function Leituras({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { perfil } = await exigirPapel(["admin", "leitor", "treasurer", "auditor"]);
  const { ok, erro } = await searchParams;
  const supabase = await createClient();
  const { data: comp } = await supabase.from("competencias").select("id, ref, status").order("ref", { ascending: false }).limit(1).maybeSingle();
  const c = comp as unknown as { id: string; ref: string; status: string } | null;
  const podeLancar = (perfil.role === "admin" || perfil.role === "leitor") && c?.status === "em_preparacao";

  let linhas: Linha[] = [];
  let falha: string | null = null;
  if (c) {
    const r = await supabase.rpc("painel_leituras", { p_comp: c.id });
    if (r.error) falha = r.error.message;
    linhas = (r.data ?? []) as unknown as Linha[];
  }

  return (
    <div>
      <Cabecalho
        titulo="Leituras de água e energia"
        subtitulo={c ? `Competência de ${mesAno(c.ref)} · leituras de ${mesAno(mesAnterior(c.ref))}` : "Nenhuma competência aberta"}
        acao={c ? <Pill situacao={c.status} /> : undefined}
      />
      <Retorno ok={ok} erro={erro} />
      {falha ? <Aviso tipo="bad">{falha}</Aviso> : null}
      {!c || c.status === "fechada" ? (
        <Aviso tipo="warn">
          Não há competência aberta para lançar leituras.{" "}
          {perfil.role === "admin" || perfil.role === "treasurer" ? (
            <Link href="/competencias" style={{ color: "var(--brand)", fontWeight: 600 }}>Abrir a próxima competência</Link>
          ) : (
            "Peça ao tesoureiro para abrir a próxima competência."
          )}
        </Aviso>
      ) : null}
      <Aviso>
        {perfil.role === "leitor"
          ? "Seu acesso é só para lançar as leituras. Valores e proprietários não aparecem para este perfil. "
          : ""}
        Água em litros (relógio em m³: multiplique por 1.000) e energia em kWh. Digite sem ponto: 123456. O consumo é a diferença para a leitura anterior. A leitura não pode ser menor que a
        anterior. Terreno sem leitura fica pendente: nada é estimado nem repetido. A primeira leitura de cada medidor é só a referência.
      </Aviso>

      <form action={salvarLeituras}>
        <input type="hidden" name="voltar" value="/leituras" />
        {c ? <input type="hidden" name="competencia" value={c.id} /> : null}
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>Terreno</th>
                <th>Medidor</th>
                <th className="r">Anterior</th>
                <th>Atual</th>
                <th className="r">Consumo</th>
                <th className="hide-m">Lançada em</th>
              </tr>
            </thead>
            <tbody>
              {linhas.length === 0 ? (
                <tr><td colSpan={6} className="mute">Nenhum medidor cadastrado.</td></tr>
              ) : (
                linhas.map((l) => {
                  const unidade = l.tipo === "agua" ? "L" : "kWh";
                  const consumo = l.atual !== null && l.anterior !== null ? Number(l.atual) - Number(l.anterior) : null;
                  return (
                    <tr key={l.meter_id}>
                      <td><b>{l.codigo}</b></td>
                      <td>{l.tipo === "agua" ? "Água" : "Energia"} ({unidade})</td>
                      <td className="r">{l.anterior === null ? <span className="mute">referência</span> : numero(l.anterior)}</td>
                      <td>
                        {podeLancar ? (
                          <>
                            <input type="hidden" name={`l_${l.meter_id}`} value={`${l.codigo} ${l.tipo === "agua" ? "água" : "energia"}`} />
                            <input
                              name={`m_${l.meter_id}`}
                              inputMode="decimal"
                              defaultValue={l.atual ?? ""}
                              aria-label={`Leitura atual de ${l.codigo} (${l.tipo})`}
                              style={{ minWidth: 110, width: "100%", padding: "6px 8px", border: "1px solid var(--line)", borderRadius: 8 }}
                            />
                          </>
                        ) : l.atual !== null ? (
                          numero(l.atual)
                        ) : (
                          <span className="mute">pendente</span>
                        )}
                      </td>
                      <td className="r">{consumo === null ? "—" : numero(consumo)}</td>
                      <td className="hide-m mute">{l.lida_em ? dataHoraBR(l.lida_em) : "—"}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {podeLancar ? (
          <div className="row" style={{ marginTop: 12 }}>
            <button type="submit" className="btn">Salvar leituras</button>
            <span className="mute">Campos vazios ficam pendentes.</span>
          </div>
        ) : null}
      </form>
    </div>
  );
}

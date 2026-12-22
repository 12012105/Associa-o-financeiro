import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { createClient } from "@/lib/supabase/server";
import { Cabecalho, Form, Retorno, Tabela } from "@/components/ui";
import { brl, dataBR, mesCurto } from "@/lib/formato";
import { cadastrarFeriado, definirParametros, definirTarifa } from "./actions";

type Par = {
  vigencia_inicio: string; mensalidade: string; agua_franquia_valor: string; agua_franquia_litros: number;
  agua_adicional_valor: string; agua_intervalo_litros: number;
};

export default async function Valores({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { perfil } = await exigirPapel(PAPEIS_EQUIPE);
  const { ok, erro } = await searchParams;
  const supabase = await createClient();
  const [p, t, f] = await Promise.all([
    supabase.from("parametros_cobranca").select("*").order("vigencia_inicio", { ascending: false }),
    supabase.from("tarifas_energia").select("vigencia_inicio, valor_kwh").order("vigencia_inicio", { ascending: false }),
    supabase.from("feriados").select("data, descricao").gte("data", "2026-01-01").order("data"),
  ]);
  const params = (p.data ?? []) as unknown as Par[];
  const tarifas = (t.data ?? []) as unknown as { vigencia_inicio: string; valor_kwh: string }[];
  const feriados = (f.data ?? []) as unknown as { data: string; descricao: string }[];
  const atual = params[0];
  const admin = perfil.role === "admin";
  const tesoureiro = admin || perfil.role === "treasurer";

  return (
    <div>
      <Cabecalho titulo="Valores e tarifas" subtitulo="Mensalidade, água, energia e feriados. Cobrança fechada nunca muda." />
      <Retorno ok={ok} erro={erro} />

      <div className="card">
        <h2>Mensalidade e água</h2>
        <Tabela
          colunas={[
            { titulo: "A partir de" },
            { titulo: "Mensalidade", direita: true },
            { titulo: "Água: mínimo", direita: true },
            { titulo: "Até (L)", direita: true, ocultarNoCelular: true },
            { titulo: "Adicional", direita: true },
            { titulo: "Por (L)", direita: true, ocultarNoCelular: true },
          ]}
          linhas={params.map((x) => [
            mesCurto(x.vigencia_inicio), brl(x.mensalidade), brl(x.agua_franquia_valor), x.agua_franquia_litros.toLocaleString("pt-BR"),
            brl(x.agua_adicional_valor), x.agua_intervalo_litros.toLocaleString("pt-BR"),
          ])}
        />
        {admin ? (
          <details className="det">
            <summary>Definir novos valores</summary>
            <Form action={definirParametros} voltar="/valores" rotulo="Salvar">
              <input type="month" name="vigencia" required aria-label="Vale a partir de" />
              <input name="mensalidade" defaultValue={atual?.mensalidade ?? "35"} aria-label="Mensalidade (R$)" title="Mensalidade (R$)" />
              <input name="franquia_valor" defaultValue={atual?.agua_franquia_valor ?? "60"} aria-label="Água: valor mínimo (R$)" title="Água: valor mínimo (R$)" />
              <input name="franquia_litros" defaultValue={atual?.agua_franquia_litros ?? "10000"} aria-label="Água: litros incluídos" title="Água: litros incluídos" />
              <input name="adicional_valor" defaultValue={atual?.agua_adicional_valor ?? "8"} aria-label="Adicional por intervalo (R$)" title="Adicional por intervalo (R$)" />
              <input name="intervalo_litros" defaultValue={atual?.agua_intervalo_litros ?? "1000"} aria-label="Intervalo adicional (L)" title="Intervalo adicional (L)" />
            </Form>
            <p className="mute">Só vale a partir de uma competência ainda não fechada.</p>
          </details>
        ) : (
          <p className="mute">Somente o administrador altera mensalidade e água.</p>
        )}
      </div>

      <div className="gap" />
      <div className="card">
        <h2>Tarifa de energia (R$ por kWh)</h2>
        <Tabela
          colunas={[{ titulo: "A partir de" }, { titulo: "R$ por kWh", direita: true }]}
          linhas={tarifas.map((x) => [mesCurto(x.vigencia_inicio), Number(x.valor_kwh).toLocaleString("pt-BR", { minimumFractionDigits: 8, maximumFractionDigits: 8 })])}
          vazio="Nenhuma tarifa informada. A energia aguarda a tarifa."
        />
        {tesoureiro ? (
          <details className="det" open>
            <summary>Informar tarifa</summary>
            <Form action={definirTarifa} voltar="/valores" rotulo="Salvar tarifa">
              <input type="month" name="vigencia" required aria-label="Vale a partir de" />
              <input name="valor" placeholder="1,13935192" required aria-label="R$ por kWh" />
            </Form>
          </details>
        ) : null}
      </div>

      <div className="gap" />
      <div className="card">
        <h2>Feriados (para o vencimento no próximo dia útil)</h2>
        <Tabela colunas={[{ titulo: "Data" }, { titulo: "Descrição" }]} linhas={feriados.map((x) => [dataBR(x.data), x.descricao])} />
        {admin ? (
          <details className="det">
            <summary>Cadastrar feriado local</summary>
            <Form action={cadastrarFeriado} voltar="/valores" rotulo="Salvar">
              <input type="date" name="data" required aria-label="Data" />
              <input name="descricao" placeholder="Descrição" required aria-label="Descrição" />
            </Form>
          </details>
        ) : null}
      </div>
    </div>
  );
}

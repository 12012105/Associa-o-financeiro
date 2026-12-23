"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { lerPlanilha, type LinhaImportacao, type Mensagem } from "@/lib/planilha";
import { importar, type Resultado } from "./actions";

const FALHA = "Não foi possível concluir. Atualize a página, confira em Terrenos se algo foi gravado e tente de novo.";

function Lista({ titulo, itens, classe }: { titulo: string; itens: Mensagem[]; classe: string }) {
  if (!itens.length) return null;
  const ordem = [...itens].sort((a, b) => a.linha - b.linha);
  return (
    <div className={`note ${classe}`} style={{ marginBottom: 12 }}>
      <b>{titulo}</b>
      <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
        {ordem.slice(0, 50).map((m, i) => <li key={i}>{m.linha ? `Linha ${m.linha}: ` : ""}{m.texto}</li>)}
      </ul>
      {ordem.length > 50 ? <p>E mais {ordem.length - 50}.</p> : null}
    </div>
  );
}

export function Importar() {
  const arquivo = useRef<HTMLInputElement>(null);
  const [ocupado, setOcupado] = useState("");
  const [erro, setErro] = useState("");
  const [linhas, setLinhas] = useState<LinhaImportacao[]>([]);
  const [erros, setErros] = useState<Mensagem[]>([]);
  const [ignoradas, setIgnoradas] = useState<string[]>([]);
  const [res, setRes] = useState<Resultado | null>(null);
  const [justificativa, setJustificativa] = useState("");

  function limpar() {
    setErro(""); setLinhas([]); setErros([]); setIgnoradas([]); setRes(null);
  }

  async function escolher(f: File | undefined) {
    limpar();
    if (!f) return;
    if (!/\.xlsx$/i.test(f.name)) return setErro("Escolha um arquivo .xlsx do Excel. Se for .xls ou .csv, salve antes como .xlsx.");
    if (f.size > 3_000_000) return setErro("Arquivo grande demais. Use a planilha-modelo, com até 500 linhas.");
    setOcupado("Conferindo a planilha...");
    try {
      let tabela;
      try {
        const { default: ler } = await import("read-excel-file/universal-single-thread");
        const abas = await ler(f);
        tabela = (abas.find((a) => a.sheet.trim().toLowerCase() === "cadastro") ?? abas[0]).data;
      } catch {
        return setErro("Não consegui abrir o arquivo. Confira se é um .xlsx sem senha.");
      }
      const lida = lerPlanilha(tabela as Parameters<typeof lerPlanilha>[0]);
      if (lida.erro) return setErro(lida.erro);
      const r = await importar(lida.linhas, false, "");
      if (r.erro || !r.res) return setErro(r.erro ?? FALHA);
      setLinhas(lida.linhas); setIgnoradas(lida.ignoradas); setErros([...lida.erros, ...r.res.erros]); setRes(r.res);
    } catch {
      setErro(FALHA);
    } finally {
      setOcupado("");
      if (arquivo.current) arquivo.current.value = ""; // permite escolher de novo o mesmo arquivo corrigido
    }
  }

  async function gravar() {
    setErro("");
    if (!justificativa.trim()) return setErro("Informe a justificativa.");
    setOcupado("Gravando...");
    try {
      const r = await importar(linhas, true, justificativa);
      if (r.erro || !r.res) setErro(r.erro ?? FALHA);
      else setRes(r.res);
    } catch {
      setErro(FALHA);
    } finally {
      setOcupado("");
    }
  }

  const s = res?.resumo;
  const numeros: [string, number][] = s
    ? [["Terrenos novos", s.terrenos], ["Proprietários novos", s.proprietarios_novos], ["Já cadastrados", s.proprietarios_existentes], ["Sem proprietário", s.sem_proprietario],
       ["Contribuintes", s.contribuintes], ["Contribuintes sem o mês", s.contribuintes_sem_mes ?? 0], ["Hidrômetros", s.hidrometros], ["Medidores de energia", s.medidores_energia]]
    : [];

  if (res?.gravado) {
    return (
      <div className="card" role="status">
        <h2>Importação concluída</h2>
        <p>{s!.terrenos} terreno(s) e {s!.proprietarios_novos} proprietário(s) cadastrados. Tudo ficou registrado na auditoria.</p>
        <Link href="/terrenos" className="btn">Ver terrenos</Link>
      </div>
    );
  }

  return (
    <>
      <div className="card">
        <h2>1. Preencha o modelo</h2>
        <p className="mute">Escreva só na aba Cadastro. Não coloque CPF: ele é informado pelo próprio proprietário no cadastro do portal.</p>
        <a href="/modelos/modelo-importacao.xlsx" download className="btn sec">Baixar planilha-modelo</a>
      </div>
      <div className="gap" />
      <div className="card">
        <h2>2. Escolha a planilha preenchida</h2>
        <input ref={arquivo} type="file" accept=".xlsx" aria-label="Planilha preenchida" disabled={!!ocupado} onChange={(e) => escolher(e.target.files?.[0])} />
        <p className="mute">O sistema só confere. Nada é gravado neste passo.</p>
        <div role="status">{ocupado}</div>
        <div className="err" role="alert">{erro}</div>
      </div>
      {res ? (
        <>
          <div className="gap" />
          <div className="card">
            <h2>3. Confira</h2>
            <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", marginBottom: 12 }}>
              {numeros.map(([l, n]) => <div key={l} className="kpi"><div className="n">{n}</div><div className="l">{l}</div></div>)}
            </div>
            <Lista titulo={`${erros.length} erro(s) para corrigir na planilha`} itens={erros} classe="bad" />
            <Lista titulo={`${res.avisos.length} aviso(s)`} itens={res.avisos} classe="warn" />
            {ignoradas.length ? <div className="note warn" style={{ marginBottom: 12 }}>Colunas ignoradas, não foram enviadas: {ignoradas.join(", ")}.</div> : null}
            {erros.length ? (
              <p><b>Nada foi gravado.</b> Corrija a planilha, salve e escolha o arquivo de novo.</p>
            ) : (
              <>
                <label className="rot" htmlFor="just">Justificativa</label>
                <input id="just" value={justificativa} onChange={(e) => setJustificativa(e.target.value)} maxLength={500} placeholder="Ex.: carga inicial dos cadastros" />
                <button type="button" className="btn" style={{ width: "100%", marginTop: 10 }} disabled={!!ocupado} onClick={gravar}>
                  {ocupado || `Gravar ${s!.terrenos} terreno(s)`}
                </button>
                <p className="mute">Grava tudo de uma vez. Não há botão para desfazer: confira os números antes.</p>
              </>
            )}
          </div>
        </>
      ) : null}
    </>
  );
}

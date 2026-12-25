"use client";

import { useActionState } from "react";
import { criarRapido, desligar, destravar, trocarPin, type EstadoRapido } from "./rapido";

type Props = { owner: string; nome: string; lotes: string[]; situacao: "sem" | "normal" | "ativo" | "travado"; ultimo: string | null };

function Cartao({ nome, lotes, pin }: { nome: string; lotes: string[]; pin: string }) {
  const site = window.location.host; // só aparece depois do clique, nunca no servidor
  const mensagem = `Acesso à Associação Estância da Lagoa\n1. Abra https://${site}/acesso-rapido?lote=${encodeURIComponent(lotes[0])}\n2. Lote: ${lotes[0]}\n3. PIN: ${pin}\nNão passe o PIN para ninguém.`;
  return (
    <div role="status">
      <div className="note okmsg noprint"><b>Pronto.</b> O PIN só aparece agora. Imprima ou envie antes de sair desta página.</div>
      <div className="cartao-acesso">
        <div className="mute">Associação Estância da Lagoa</div>
        <b style={{ fontSize: 18 }}>{nome}</b>
        <p style={{ margin: "8px 0 0" }}>1. No celular, abra:<br /><b style={{ fontSize: 15, overflowWrap: "anywhere" }}>{site}/acesso-rapido</b></p>
        <p style={{ margin: "8px 0 0" }}>2. Digite:</p>
        <dl><div><dt>Lote</dt><dd>{lotes[0]}</dd></div><div><dt>PIN</dt><dd>{pin}</dd></div></dl>
        <small>Guarde este cartão e não mostre o PIN a ninguém. Esqueceu ou perdeu? Peça outro à administração.</small>
      </div>
      <div className="noprint" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" className="btn sm" onClick={() => window.print()}>Imprimir cartão</button>
        <a className="btn sm sec" href={`https://wa.me/?text=${encodeURIComponent(mensagem)}`} target="_blank" rel="noopener noreferrer">Enviar pelo WhatsApp</a>
      </div>
    </div>
  );
}

function Acao({ owner, rotulo, exemplo, acao, estado, enviando, variante = "sec" }: { owner: string; rotulo: string; exemplo: string; acao: (fd: FormData) => void; estado: EstadoRapido; enviando: boolean; variante?: string }) {
  return (
    <form action={acao} className="inline">
      <input type="hidden" name="owner" value={owner} />
      <input name="justificativa" placeholder={exemplo} required maxLength={500} aria-label={`Justificativa: ${rotulo}`} />
      <button type="submit" className={`btn sm ${variante}`} disabled={enviando}>{enviando ? "Aguarde..." : rotulo}</button>
      <div className="err" role="alert">{estado.erro ?? ""}</div>
    </form>
  );
}

export function AcessoRapido({ owner, nome, lotes, situacao, ultimo }: Props) {
  const [novo, criar, criando] = useActionState<EstadoRapido, FormData>(criarRapido, {});
  const [troca, trocar, trocando] = useActionState<EstadoRapido, FormData>(trocarPin, {});
  const [solto, soltar, soltando] = useActionState<EstadoRapido, FormData>(destravar, {});
  const [fim, encerrar, encerrando] = useActionState<EstadoRapido, FormData>(desligar, {});
  const ligado = situacao === "ativo" || situacao === "travado";
  const pin = ligado ? ((troca.em ?? 0) > (novo.em ?? 0) ? troca.pin : novo.pin) : undefined; // sempre o último sorteado

  return (
    <div className="card">
      <h2>Acesso rápido (lote e PIN)</h2>
      {situacao === "sem" ? (
        <>
          {fim.ok ? <div className="note okmsg" role="status">{fim.ok}</div> : null}
          <p className="mute">Para quem tem dificuldade com e-mail e senha. O sistema sorteia um PIN de 4 números e mostra um cartão para entregar à pessoa.</p>
          {lotes.length ? <Acao owner={owner} rotulo="Criar acesso rápido" exemplo="Justificativa. Ex.: não usa e-mail" acao={criar} estado={novo} enviando={criando} variante="" /> : <p>Vincule um terreno a este proprietário primeiro.</p>}
        </>
      ) : situacao === "normal" ? (
        <p className="mute">Este proprietário já entra no portal com e-mail e senha.</p>
      ) : (
        <>
          {pin ? <Cartao key={pin} nome={nome} lotes={lotes} pin={pin} /> : null}
          {solto.ok && situacao === "ativo" && !pin ? <div className="note okmsg" role="status">{solto.ok}</div> : null}
          <p className="mute">
            {lotes.length ? <>Entra com o lote <b>{lotes.join(" ou ")}</b> e o PIN. </> : "Sem terreno ativo: não consegue entrar. "}
            {ultimo ? `Última entrada: ${ultimo}.` : "Ainda não entrou."}
          </p>
          {situacao === "travado" ? (
            <div className="note bad"><b>Travado após 5 erros.</b> Fale com a pessoa antes de destravar: pode ser outra tentando entrar.
              <Acao owner={owner} rotulo="Destravar" exemplo="Justificativa" acao={soltar} estado={solto} enviando={soltando} />
            </div>
          ) : null}
          <details className="det"><summary>Esqueceu o PIN: gerar outro</summary>
            <Acao owner={owner} rotulo="Gerar outro PIN" exemplo="Justificativa" acao={trocar} estado={troca} enviando={trocando} />
          </details>
          <details className="det"><summary>Perdeu o celular ou não usa mais: desligar</summary>
            <p className="mute">Quem estiver conectado perde o acesso. Depois, você pode criar outro acesso rápido ou a pessoa pode se cadastrar com e-mail.</p>
            <Acao owner={owner} rotulo="Desligar" exemplo="Justificativa" acao={encerrar} estado={fim} enviando={encerrando} variante="bad" />
          </details>
        </>
      )}
    </div>
  );
}

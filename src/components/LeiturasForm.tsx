"use client";

import { useEffect, useState } from "react";
import type { LeituraAnterior } from "@/lib/demo/dados";

type Valores = Record<string, { agua: string; energia: string }>;

function consumo(anterior: number, atual: string): { texto: string; erro: boolean } {
  if (atual.trim() === "") return { texto: "—", erro: false };
  const n = Number(atual.replace(",", "."));
  if (!Number.isFinite(n)) return { texto: "valor inválido", erro: true };
  if (n < anterior) return { texto: "menor que a anterior", erro: true };
  return { texto: String(Math.round((n - anterior) * 100) / 100), erro: false };
}

export function LeiturasForm({ itens }: { itens: LeituraAnterior[] }) {
  const [valores, setValores] = useState<Valores>({});
  const [aviso, setAviso] = useState(false);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(false), 3000);
    return () => clearTimeout(t);
  }, [aviso]);

  function mudar(terreno: string, campo: "agua" | "energia", valor: string) {
    setValores((v) => ({
      ...v,
      [terreno]: { agua: v[terreno]?.agua ?? "", energia: v[terreno]?.energia ?? "", [campo]: valor },
    }));
  }

  return (
    <>
      <div className="tw">
        <table>
          <thead>
            <tr>
              <th>Terreno</th>
              <th>Água anterior (L)</th>
              <th>Água atual (L)</th>
              <th>Consumo (L)</th>
              <th>Energia anterior (kWh)</th>
              <th>Energia atual (kWh)</th>
              <th>Consumo (kWh)</th>
            </tr>
          </thead>
          <tbody>
            {itens.map((i) => {
              const v = valores[i.terreno] ?? { agua: "", energia: "" };
              const ca = consumo(i.aguaLitros, v.agua);
              const ce = consumo(i.energiaKwh, v.energia);
              return (
                <tr key={i.terreno}>
                  <td><b>{i.terreno}</b></td>
                  <td>{i.aguaLitros.toLocaleString("pt-BR")}</td>
                  <td>
                    <input
                      inputMode="decimal"
                      aria-label={`Água atual de ${i.terreno}`}
                      value={v.agua}
                      onChange={(e) => mudar(i.terreno, "agua", e.target.value)}
                      style={{ minWidth: 110 }}
                    />
                  </td>
                  <td style={ca.erro ? { color: "var(--bad)" } : undefined}>{ca.texto}</td>
                  <td>{i.energiaKwh.toLocaleString("pt-BR")}</td>
                  <td>
                    <input
                      inputMode="decimal"
                      aria-label={`Energia atual de ${i.terreno}`}
                      value={v.energia}
                      onChange={(e) => mudar(i.terreno, "energia", e.target.value)}
                      style={{ minWidth: 110 }}
                    />
                  </td>
                  <td style={ce.erro ? { color: "var(--bad)" } : undefined}>{ce.texto}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <button type="button" className="btn" onClick={() => setAviso(true)}>
          Salvar leituras
        </button>
        <button type="button" className="btn sec" disabled>
          Anexar foto do medidor (em breve)
        </button>
      </div>
      {aviso ? (
        <div className="toast" role="status">
          Demonstração: nada foi gravado.
        </div>
      ) : null}
    </>
  );
}

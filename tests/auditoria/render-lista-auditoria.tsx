// Renderiza o componente REAL src/components/ListaAuditoria.tsx com retornos reais da função
// listar_auditoria (capturados no banco de testes, dados fictícios). Não há cópia do componente.
// Execução: bash tests/auditoria/run.sh
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { ListaAuditoria } from "../../src/components/ListaAuditoria";

console.log("arquivo_importado=src/components/ListaAuditoria.tsx sha256=" + createHash("sha256").update(readFileSync("src/components/ListaAuditoria.tsx")).digest("hex").slice(0, 16));
const dados = JSON.parse(readFileSync("tests/auditoria/retornos-funcao.json", "utf8"));
const emailsAssoc = ["t-assoc-a@example.invalid", "removido@exemplo.invalid"];
let falhas = 0;
for (const perfil of ["admin", "auditor"] as const) {
  const html = renderToStaticMarkup(<ListaAuditoria registros={dados[perfil]} />);
  const vaza = emailsAssoc.filter((e) => html.includes(e));
  const ok =
    perfil === "auditor"
      ? vaza.length === 0 &&
        html.includes("Associado (e-mail não exibido)") &&
        html.includes("Usuário removido (e-mail não exibido)") &&
        html.includes("t-tesoureiro@example.invalid") &&
        html.includes("[e-mail oculto]")
      : vaza.length === 2; // controle: o admin recebe e vê os e-mails (regra permitida)
  if (!ok) falhas++;
  console.log(`${perfil}: ${ok ? "OK" : "FALHOU"} emails_de_associado_ou_removido_na_tela=${JSON.stringify(vaza)}`);
}
process.exit(falhas ? 1 : 0);

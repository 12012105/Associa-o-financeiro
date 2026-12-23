import { exigirPapel } from "@/lib/auth";
import { Cabecalho } from "@/components/ui";
import { Importar } from "./Importar";

export default async function PaginaImportar() {
  await exigirPapel(["admin"]);
  return (
    <div>
      <Cabecalho titulo="Importar cadastros" subtitulo="Terrenos e proprietários, a partir de uma planilha. Nada é gravado antes da conferência." />
      <Importar />
    </div>
  );
}

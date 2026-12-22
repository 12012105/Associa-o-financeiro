import { exigirPapel } from "@/lib/auth";
import { AvisoPrevia, Aviso, Cabecalho } from "@/components/ui";
import { LeiturasForm } from "@/components/LeiturasForm";
import { leiturasAnteriores } from "@/lib/demo/dados";

export default async function Leituras() {
  const { perfil } = await exigirPapel(["admin", "leitor"]);

  return (
    <div>
      <Cabecalho
        titulo="Leituras de água e energia"
        subtitulo="Leitura mensal dos medidores de cada terreno · referência: dezembro de 2026"
      />
      <AvisoPrevia>
        Terrenos e leituras fictícios. Nada é gravado nesta demonstração.
      </AvisoPrevia>
      <Aviso>
        {perfil.role === "leitor"
          ? "Seu acesso é só para lançar as leituras, que alimentam o cálculo das cobranças. Valores, proprietários e saldos não aparecem para este perfil."
          : "O operador de leituras só lança as leituras, que alimentam o cálculo das cobranças. Ele não vê valores financeiros nem proprietários."}{" "}
        O consumo é calculado pela diferença para a leitura anterior. Se faltar uma leitura, ela fica registrada como
        ausente e não é estimada.
      </Aviso>
      <LeiturasForm itens={leiturasAnteriores} />
    </div>
  );
}

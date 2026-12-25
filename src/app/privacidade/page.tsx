import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Política de privacidade · Associação Estância da Lagoa",
  description: "Como a Associação Estância da Lagoa usa e protege os dados pessoais no sistema financeiro.",
};

const CONTATO = "sistema.estanciadalagoa@gmail.com";

export default function Privacidade() {
  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: 16 }}>
      <article className="card" style={{ lineHeight: 1.6 }}>
        <h1 style={{ fontSize: 24 }}>Política de privacidade</h1>
        <p className="mute" style={{ marginBottom: 12 }}>Associação Estância da Lagoa · Sistema financeiro · Atualizada em 24/12/2026</p>

        <p>
          Este sistema serve para a associação cadastrar terrenos e proprietários, registrar o consumo de água e energia, gerar cobranças,
          conferir pagamentos e prestar contas. Esta página explica quais dados pessoais são usados e por quê.
        </p>

        <h2 style={{ fontSize: 18, marginTop: 20 }}>Quais dados usamos</h2>
        <ul style={{ listStyle: "disc", paddingLeft: 20 }}>
          <li><b>Proprietários:</b> nome, telefone, e-mail e terrenos.</li>
          <li><b>CPF:</b> pedido só no cadastro de acesso, para conferir a identidade. O número completo não fica guardado: gravamos um código que não permite ler o CPF e os 4 últimos dígitos.</li>
          <li><b>Movimentação:</b> leituras de água e energia, cobranças, pagamentos informados e a situação de cada um.</li>
          <li><b>Acesso:</b> e-mail de login, senha embaralhada (ninguém consegue lê-la) (ou lote e PIN, também embaralhado, para quem usa o acesso rápido) e o registro de quem fez cada operação, com data e hora.</li>
        </ul>

        <h2 style={{ fontSize: 18, marginTop: 20 }}>Para que usamos</h2>
        <p>
          Para administrar a associação: cobrar as mensalidades e o consumo, controlar pagamentos e despesas, prestar contas, liberar e
          proteger os acessos e cumprir obrigações legais. Não usamos os dados para propaganda e não os vendemos.
        </p>

        <h2 style={{ fontSize: 18, marginTop: 20 }}>Quem pode ver</h2>
        <ul style={{ listStyle: "disc", paddingLeft: 20 }}>
          <li><b>O proprietário</b> vê os próprios dados e as informações dos terrenos vinculados a ele. Em terreno com mais de um dono, todos veem as cobranças do terreno.</li>
          <li><b>A equipe autorizada</b> da associação vê o necessário para a sua função.</li>
          <li><b>A área de transparência</b> mostra só totais, sem nomes nem terrenos.</li>
        </ul>

        <h2 style={{ fontSize: 18, marginTop: 20 }}>Empresas que nos prestam serviço</h2>
        <p>
          O sistema funciona com serviços de tecnologia que guardam ou processam os dados em nosso nome: Supabase (banco de dados, em São Paulo),
          Vercel (hospedagem do site), Google (envio de e-mails e cópias de segurança), GitHub (rotina das cópias) e Cloudflare (proteção contra robôs).
          Alguns deles podem processar dados fora do Brasil.
        </p>

        <h2 style={{ fontSize: 18, marginTop: 20 }}>Cópias de segurança no Google Drive</h2>
        <p>
          A associação usa um aplicativo próprio, chamado <b>Backup Estancia</b>, para guardar cópias de segurança criptografadas no Google Drive
          <b> da própria associação</b>. Ele não acessa a conta Google de proprietários nem de visitantes. A permissão usada alcança apenas os arquivos
          que o aplicativo criou, e as informações obtidas do Google não são usadas para outra finalidade nem compartilhadas com terceiros.
        </p>

        <h2 style={{ fontSize: 18, marginTop: 20 }}>Por quanto tempo guardamos</h2>
        <p>
          O histórico financeiro e o registro de operações são mantidos enquanto forem necessários para a prestação de contas e para as obrigações
          da associação, mesmo depois da venda do terreno. As cópias de segurança são apagadas quando vencem.
        </p>

        <h2 style={{ fontSize: 18, marginTop: 20 }}>Cookies</h2>
        <p>Usamos apenas os necessários para manter você conectado. Não há cookies de propaganda nem de rastreamento.</p>

        <h2 style={{ fontSize: 18, marginTop: 20 }}>Seus direitos</h2>
        <p>
          A Lei Geral de Proteção de Dados (LGPD) garante a você saber quais dados temos, corrigir o que estiver errado e pedir informações ou a
          exclusão do que não precisarmos manter. Escreva para <a href={`mailto:${CONTATO}`} style={{ color: "var(--brand)" }}>{CONTATO}</a>.
          Podemos pedir uma confirmação de identidade antes de atender. Você também pode procurar a Autoridade Nacional de Proteção de Dados (ANPD).
        </p>

        <h2 style={{ fontSize: 18, marginTop: 20 }}>Mudanças</h2>
        <p>Se esta política mudar, a nova versão será publicada nesta página, com a data atualizada.</p>

        <p style={{ marginTop: 20 }}><Link href="/login" className="btn sec">Voltar</Link></p>
      </article>
    </main>
  );
}

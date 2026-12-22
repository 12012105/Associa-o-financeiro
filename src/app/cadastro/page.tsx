import { FormularioCadastro } from "./FormularioCadastro";

export default function Cadastro() {
  return (
    <main className="auth">
      <div className="card">
        <h1 style={{ fontSize: 22 }}>Cadastro de proprietário</h1>
        <p className="mute">
          O cadastro é público, mas o acesso só é liberado depois da aprovação da administração.
        </p>
        <div className="note warn" style={{ margin: "10px 0" }}>
          <b>Demonstração.</b> Nada é enviado nem gravado. Use dados fictícios.
        </div>
        <FormularioCadastro />
      </div>
    </main>
  );
}

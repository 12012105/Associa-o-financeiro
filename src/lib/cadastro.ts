// Validação do cadastro público. Usada no navegador (ajuda) e no servidor (a que vale).
export type DadosCadastro = { nome: string; cpf: string; telefone: string; email: string; terreno: string; senha: string };

export function cpfValido(cpf: string): boolean {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const digito = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(cpf[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return digito(9) === Number(cpf[9]) && digito(10) === Number(cpf[10]);
}

// Proprietário vê só os próprios dados; a equipe vê os de todos e precisa de senha maior.
export const SENHA_MINIMA = 8;
export const SENHA_MINIMA_EQUIPE = 10;

// Mostradas na tela enquanto a pessoa digita. Mesmas regras de erroSenha.
export function regrasSenha(senha: string, senha2: string, minimo = SENHA_MINIMA): { texto: string; ok: boolean }[] {
  return [
    { texto: `${minimo} caracteres ou mais`, ok: senha.length >= minimo },
    { texto: "Pelo menos uma letra", ok: /[A-Za-zÀ-ÿ]/.test(senha) },
    { texto: "Pelo menos um número", ok: /\d/.test(senha) },
    { texto: "As duas senhas iguais", ok: senha !== "" && senha === senha2 },
  ];
}

export function erroSenha(senha: string, senha2: string, minimo = SENHA_MINIMA): string | null {
  if (senha.length < minimo || !/[A-Za-zÀ-ÿ]/.test(senha) || !/\d/.test(senha))
    return `A senha precisa ter pelo menos ${minimo} caracteres, com letras e números.`;
  if (new TextEncoder().encode(senha).length > 72) return "A senha é longa demais. Use até 72 caracteres.";
  if (senha !== senha2) return "As duas senhas não são iguais.";
  return null;
}

export function emailValido(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function lerCadastro(fd: FormData): { dados?: DadosCadastro; erro?: string } {
  const t = (c: string) => String(fd.get(c) ?? "").trim();
  const dados: DadosCadastro = {
    nome: t("nome").replace(/\s+/g, " "),
    cpf: t("cpf").replace(/\D/g, ""),
    telefone: t("telefone").replace(/\D/g, ""),
    email: t("email").toLowerCase(),
    terreno: t("terreno"),
    senha: String(fd.get("senha") ?? ""),
  };
  if (dados.nome.length < 5 || dados.nome.length > 120 || !dados.nome.includes(" ")) return { erro: "Informe o nome completo." };
  if (!cpfValido(dados.cpf)) return { erro: "CPF inválido. Confira os números." };
  if (!/^\d{10,11}$/.test(dados.telefone)) return { erro: "Informe o telefone com DDD." };
  if (!emailValido(dados.email)) return { erro: "Informe um e-mail válido." };
  if (!dados.terreno || dados.terreno.length > 40) return { erro: "Informe o número do terreno." };
  const senhaRuim = erroSenha(dados.senha, String(fd.get("senha2") ?? ""));
  if (senhaRuim) return { erro: senhaRuim };
  if (fd.get("declaro") !== "on") return { erro: "É preciso declarar que você é o proprietário do terreno." };
  return { dados };
}

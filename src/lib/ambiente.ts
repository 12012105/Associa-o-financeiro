import "server-only";

// Só a publicação oficial da Vercel conta como produção. Preview e computador local são ambiente de testes.
export const ambienteDeTestes = () => process.env.VERCEL_ENV !== "production";

// Endereço divulgado do sistema oficial. Os links enviados às pessoas usam sempre este, mesmo se quem gerou entrou por outro.
export const ENDERECO_OFICIAL = "https://estanciadalagoa.vercel.app";

import "server-only";

// Só a publicação oficial da Vercel conta como produção. Preview e computador local são ambiente de testes.
export const ambienteDeTestes = () => process.env.VERCEL_ENV !== "production";

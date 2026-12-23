// Carregado no servidor do teste: responde no lugar da Cloudflare. Token "RUIM" é recusado.
const real = globalThis.fetch;
globalThis.fetch = async (u, o) =>
  String(u?.url ?? u).startsWith("https://challenges.cloudflare.com/")
    ? Response.json({ success: new URLSearchParams(String(o.body)).get("response").startsWith("BOM") })
    : real(u, o);

// Controle do aplicativo instalado. Guarda SÓ a tela "Sem conexão" e o ícone dela.
// Nenhuma página, cobrança ou resposta do sistema é guardada no aparelho.
// EMERGÊNCIA: trocar para true e publicar desliga este recurso em todos os aparelhos.
const DESLIGADO = false;
const GUARDA = "estancia-sem-conexao-1";
const ARQUIVOS = ["/sem-conexao.html", "/icones/icone-192.png"];

self.addEventListener("install", (e) => {
  self.skipWaiting();
  if (!DESLIGADO) e.waitUntil(caches.open(GUARDA).then((c) => c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: "reload" })))));
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const n of await caches.keys()) if (DESLIGADO || n !== GUARDA) await caches.delete(n);
    if (DESLIGADO) await self.registration.unregister();
    else await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  if (DESLIGADO || e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (e.request.mode === "navigate") {
    // Sempre a internet. Só quando ela falha aparece a tela de aviso.
    e.respondWith(fetch(e.request).catch(async () => (await caches.match("/sem-conexao.html")) || Response.error()));
  } else if (url.origin === self.location.origin && url.pathname === ARQUIVOS[1]) {
    e.respondWith(fetch(e.request).catch(async () => (await caches.match(ARQUIVOS[1])) || Response.error()));
  }
});

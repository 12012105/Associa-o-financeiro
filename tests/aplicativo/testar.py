# Aplicativo instalável, num navegador com login e banco SIMULADOS. Nada sai da máquina.
# Antes: VERSAO_TESTE=v1 NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:4010 NEXT_PUBLIC_SUPABASE_ANON_KEY=x npx next build
import base64, json, os, subprocess, sys, threading, time, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
U = "00000000-0000-4000-8000-000000000001"; W = "http://127.0.0.1:4017"; est = {"valor": "35", "papel": "admin", "vivo": True}; ped = []; res = []
FERIADO = {"cadastrar_feriado"}
class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self, *a): pass
    def sai(self, r, s=200):
        b = json.dumps(r).encode(); self.send_response(s); self.send_header("content-type", "application/json"); self.send_header("content-length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        o = {"id": U, "email": "a@b.invalid", "full_name": "Fictício", "role": est["papel"], "active": True}; um = "vnd.pgrst.object" in (self.headers.get("accept") or "")
        if "/auth/v1/user" in self.path: self.sai({"id": U, "aud": "authenticated", "role": "authenticated", "email": "a@b.invalid", "app_metadata": {}, "user_metadata": {}, "created_at": "2026-01-01T00:00:00Z"})
        elif "/profiles" in self.path: self.sai(o if um else [o])
        elif "/parametros_cobranca" in self.path: self.sai([{"vigencia_inicio": "2027-01-01", "mensalidade": est["valor"], "agua_franquia_valor": "60", "agua_franquia_litros": 10000, "agua_adicional_valor": "8", "agua_intervalo_litros": 1000}])
        else: self.sai([])
    def do_POST(self):
        self.rfile.read(int(self.headers.get("content-length") or 0)); ped.append(self.path); self.sai([] if "rpc" in self.path else {})
threading.Thread(target=ThreadingHTTPServer(("127.0.0.1", 4010), H).serve_forever, daemon=True).start()
srv = subprocess.Popen(["node", "node_modules/next/dist/bin/next", "start", "-p", "4017"], env={**os.environ, "NEXT_PUBLIC_SUPABASE_URL": "http://127.0.0.1:4010", "NEXT_PUBLIC_SUPABASE_ANON_KEY": "x", "VERCEL_ENV": "production"}, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)
b64 = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip("=")
def sessao():
    exp = int(time.time()) + 36000; tok = b64({"alg": "HS256", "typ": "JWT"}) + "." + b64({"sub": U, "exp": exp, "role": "authenticated"}) + ".x"
    return {"name": "sb-127-auth-token", "value": "base64-" + b64({"access_token": tok, "refresh_token": "r", "token_type": "bearer", "expires_in": 36000, "expires_at": exp, "user": {"id": U}}), "url": W}
def ok(n, c, x=""): res.append(bool(c)); print("OK  " if c else "ERRO", n, "" if c else str(x)[:400], flush=True)
def pega(c):
    try:
        with urllib.request.urlopen(W + c) as r: return r.status, r.url, dict((k.lower(), v) for k, v in r.headers.items()), r.read()
    except urllib.error.HTTPError as e: return e.code, "", {}, b""
SW = Path("public/sw.js"); original = SW.read_text()
VIS = "s => { Object.defineProperty(document, 'visibilityState', {value: s, configurable: true}); document.dispatchEvent(new Event('visibilitychange')); }"
try:
    time.sleep(4)
    for c, t in (("/manifest.webmanifest", "manifest"), ("/sw.js", "javascript"), ("/sem-conexao.html", "html"), ("/icones/icone-512.png", "png"), ("/api/versao", "json")):
        s, u, h, _ = pega(c); ok(f"{c} abre sem login", s == 200 and u.endswith(c) and t in h["content-type"], (s, u, h))
    ok("controle do aplicativo nunca fica guardado", "no-store" in pega("/sw.js")[2]["cache-control"])
    m = json.loads(pega("/manifest.webmanifest")[3]); ok("nome e nome curto", (m["name"], m["short_name"], m["display"]) == ("Associação Estância da Lagoa", "Estância", "standalone"))
    ok("telas internas continuam exigindo login", all(pega(c)[1].endswith("/login") for c in ("/painel", "/portal", "/cobrancas"))); ok("aviso de uso sem login é recusado", pega("/api/uso")[0] == 401)
    rq = urllib.request.Request(W + "/login?a=1", headers={"Host": "associa-o-financeiro-256h.vercel.app"})
    class N(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *a): return None
    try: urllib.request.build_opener(N).open(rq); ok("endereço antigo leva ao oficial", False)
    except urllib.error.HTTPError as e: ok("endereço antigo leva ao oficial", e.code == 307 and e.headers["location"] == "https://estanciadalagoa.vercel.app/login?a=1", e.headers["location"])
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-proxy-server"])
        def novo(logado=True, papel="admin", relogio=False, **k):
            est["papel"] = papel; c = b.new_context(viewport={"width": 390, "height": 844}, **k)
            if logado: c.add_cookies([sessao()])
            g = c.new_page()
            if relogio: g.clock.install()
            return c, g
        c, g = novo(False); g.goto(W + "/login"); g.evaluate("navigator.serviceWorker.ready.then(() => 1)"); g.reload()
        e = c.new_cdp_session(g).send("Page.getInstallabilityErrors")["installabilityErrors"]; ok("o navegador considera o sistema instalável", [x for x in e if x["errorId"] != "in-incognito"] == [], e)
        bt = g.get_by_role("button", name="Instalar aplicativo"); ok("sem convite do navegador, computador não mostra o botão", bt.count() == 0)
        g.evaluate("() => { const e = new Event('beforeinstallprompt', {cancelable: true}); e.prompt = async () => { window.chamou = 1; }; e.userChoice = Promise.resolve({outcome: 'accepted'}); dispatchEvent(e); }")
        bt.click(); g.wait_for_timeout(200); ok("botão chama a instalação e some depois de aceitar", g.evaluate("window.chamou") == 1 and bt.count() == 0); c.close()
        c, g = novo(False, user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"); g.goto(W + "/login"); g.screenshot(path="/tmp/pwa_login.png")
        g.get_by_role("button", name="Instalar aplicativo").click(); ok("iPhone mostra o passo a passo", g.get_by_text("Adicionar à Tela de Início").is_visible()); g.screenshot(path="/tmp/pwa_iphone.png"); c.close()

        c, g = novo(); g.goto(W + "/valores"); g.evaluate("navigator.serviceWorker.ready.then(() => 1)"); valor = lambda: g.locator("tbody tr").first.inner_text(); vis = lambda: g.locator(".card").first.is_visible()
        ok("mostra a hora dos dados", g.get_by_text("Atualizado às").is_visible()); g.screenshot(path="/tmp/pwa_valores.png")
        for t in ("/painel", "/cobrancas", "/portal", "/valores"): g.goto(W + t)
        guardado = g.evaluate("(async () => { const o = []; for (const n of await caches.keys()) for (const r of await (await caches.open(n)).keys()) o.push(new URL(r.url).pathname); return [o.sort(), Object.keys(localStorage), Object.keys(sessionStorage), (await indexedDB.databases()).length]; })()")
        ok("no aparelho ficam só a tela de aviso e o ícone", guardado[0] == ["/icones/icone-192.png", "/sem-conexao.html"] and guardado[1] == [] and guardado[3] == 0, guardado)

        g.get_by_text("Cadastrar feriado local").click(); g.fill("input[name=descricao]", "Feriado de teste"); g.fill("input[name=data]", "2027-05-10"); ped.clear(); c.set_offline(True); g.get_by_text("Sem conexão.").wait_for()
        ok("sem internet: aviso e valores escondidos", not vis()); g.screenshot(path="/tmp/pwa_offline.png")
        g.evaluate("[...document.querySelectorAll('form')].forEach(f => f.requestSubmit())"); g.evaluate("document.querySelector('nav a[href=\"/cobrancas\"]').click()"); g.wait_for_timeout(500)
        ok("sem internet: nada é enviado e a página não é trocada", ped == [] and g.url.endswith("/valores"), ped)
        est["valor"] = "41"; c.set_offline(False); g.get_by_text("41,00").wait_for(); g.wait_for_function("!document.documentElement.hasAttribute('data-antigo')")
        ok("internet voltou: busca os valores novos e mantém o que foi digitado", vis() and g.input_value("input[name=descricao]") == "Feriado de teste" and ped == [])
        c.set_offline(True); g.goto(W + "/cobrancas", wait_until="commit"); ok("abrir uma página sem internet mostra a tela de aviso", g.get_by_text("Sem conexão com a internet").count() == 1); c.set_offline(False); g.wait_for_url("**/cobrancas"); c.close()

        c, g = novo(relogio=True); g.goto(W + "/valores"); g.get_by_text("Atualizado às").wait_for(); g.evaluate(VIS, "hidden"); ok("ao sair do aplicativo, os valores são cobertos na hora", not vis()); g.clock.run_for(10000); g.evaluate(VIS, "visible"); ok("volta rápida: mostra sem buscar de novo", vis())
        c.route("**/valores*", lambda r: (time.sleep(1), r.continue_())); g.evaluate(VIS, "hidden"); g.clock.run_for(120000); est["valor"] = "52"; g.evaluate(VIS, "visible"); coberto = not vis()
        for _ in range(40):
            g.clock.run_for(100); g.wait_for_timeout(100)
            if vis(): break
        ok("volta depois de 1 minuto: só mostra depois de buscar o valor novo", coberto and vis() and "52,00" in valor(), (coberto, valor())); c.close()

        c, g = novo(); g.goto(W + "/valores"); g.get_by_text("Cadastrar feriado local").click(); g.fill("input[name=descricao]", "X"); g.fill("input[name=data]", "2027-05-10"); ped.clear(); n = []
        c.route("**/valores*", lambda r: (n.append(1), r.abort()) if r.request.method == "POST" else r.continue_()); g.locator("form", has=g.locator("input[name=descricao]")).get_by_role("button").click()
        g.get_by_text("não sabemos se foi").wait_for(); g.wait_for_timeout(1500); ok("internet cai no meio do envio: avisa e não repete sozinho", len(n) == 1 and not any("feriado" in x for x in ped), (n, ped)); c.close()

        c, g = novo(); g.goto(W + "/valores"); c.route("**/api/versao", lambda r: r.fulfill(json={"versao": "v2"})); cargas = []; g.on("load", lambda *_: cargas.append(1)); g.get_by_text("Informar tarifa").wait_for(); g.fill("input[name=valor]", "1"); g.evaluate(VIS, "visible"); g.get_by_text("Há uma versão nova").wait_for(); ok("versão nova com algo digitado: avisa e não perde", cargas == [] and g.input_value("input[name=valor]") == "1")
        c.unroute("**/api/versao"); g.goto(W + "/valores"); k = []; cargas.clear(); c.route("**/api/versao", lambda r: (k.append(1), r.fulfill(json={"versao": "v2" if len(k) == 1 else "v1"}))); g.evaluate(VIS, "visible"); g.wait_for_timeout(1500); ok("versão nova sem nada digitado: atualiza sozinho, uma vez", len(cargas) == 1, cargas); c.close()

        uso = lambda c: next((x for x in c.cookies() if x["name"] == "uso_equipe"), None)
        c, g = novo(); g.goto(W + "/valores"); g.wait_for_timeout(800); k = uso(c); ok("equipe: hora do último uso marcada só pelo servidor", k and k["httpOnly"] and abs(time.time() * 1000 - int(k["value"])) < 60000, k)
        c.add_cookies([{**{x: k[x] for x in ("name", "domain", "path", "httpOnly", "sameSite")}, "value": str(int(time.time() * 1000) - 31 * 60000)}]); g.goto(W + "/cobrancas")
        ok("30 minutos sem uso: pede a senha de novo", "/login?motivo=tempo" in g.url and g.get_by_text("digite a senha de novo").is_visible() and not uso(c) and not any(x["name"].startswith("sb-") for x in c.cookies()), (g.url, [x["name"] for x in c.cookies()])); g.screenshot(path="/tmp/pwa_tempo.png")
        c.add_cookies([sessao()]); g.goto(W + "/valores"); ok("depois de entrar de novo, funciona normalmente", g.url.endswith("/valores")); c.close()
        c, g = novo(relogio=True); g.goto(W + "/valores"); g.wait_for_timeout(500); k = uso(c); g.clock.run_for(29 * 60000 + 20000); ok("avisa antes de encerrar", g.get_by_text("Sem uso há quase 30 minutos").is_visible())
        g.mouse.wheel(0, 5); g.wait_for_timeout(200); g.clock.run_for(20000); ok("tocar na tela mantém conectado", g.get_by_text("Sem uso há quase").count() == 0)
        c.add_cookies([{**{x: k[x] for x in ("name", "domain", "path", "httpOnly", "sameSite")}, "value": str(int(time.time() * 1000) - 31 * 60000)}]); g.clock.run_for(31 * 60000); g.wait_for_url("**/login?motivo=tempo"); ok("tela aberta e parada por 30 minutos: vai para o login", True); c.close()
        for papel, t in (("leitor", "/leituras"), ("associado", "/portal")):
            c, g = novo(papel=papel); g.goto(W + t); g.wait_for_timeout(700); ok(f"{papel}: não pede a senha por tempo", g.url.endswith(t) and not uso(c), g.url); c.close()

        c, g = novo(); g.goto(W + "/valores"); g.evaluate("navigator.serviceWorker.ready.then(() => 1)"); SW.write_text(original.replace("DESLIGADO = false", "DESLIGADO = true")); g.evaluate("navigator.serviceWorker.getRegistration().then(r => r.update())"); g.wait_for_timeout(1500)
        ok("botão de emergência desliga e limpa o aparelho", g.evaluate("(async () => [(await caches.keys()).length, (await navigator.serviceWorker.getRegistrations()).length])()") == [0, 0]); c.close(); b.close()
finally: SW.write_text(original); srv.kill()
print(f"{sum(res)} de {len(res)}"); sys.exit(0 if res and all(res) else 1)

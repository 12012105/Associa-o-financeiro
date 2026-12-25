# Acesso rápido (lote e PIN) no navegador, com Supabase e Cloudflare simulados. As regras do banco estão em testes/0024_acesso_rapido.sql.
import base64, hashlib, hmac, json, os, re, subprocess, sys, threading, time, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ADM = "00000000-0000-4000-8000-000000000001"; N = "00000000-0000-4000-8000-000000000002"; O = "00000000-0000-4000-8000-0000000000a1"; V = "00000000-0000-4000-8000-0000000000b2"; K = "ficticia-0123456789-0123456789-0123456789"
JWT = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJleHAiOjQxMDAwMDAwMDAsInN1YiI6IjEifQ.c2ln"; ped = []; est = {"papel": "admin", "rapido": None, "pin": None, "email": None, "repetir": 0, "entrar": None, "criar": True}
Q = lambda i: {"id": i, "aud": "authenticated", "role": "authenticated", "email": "x@exemplo.invalid", "app_metadata": {}, "user_metadata": {}, "created_at": "2026-01-01T00:00:00Z"}
h = lambda o, p: hmac.new(K.encode(), f"pin:{o}:{p}".encode(), hashlib.sha256).hexdigest()
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def r(self, o, c=200):
        b = json.dumps(o).encode(); self.send_response(c); self.send_header("content-type", "application/json"); self.send_header("content-length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        um = "vnd.pgrst.object" in (self.headers.get("accept") or ""); p = self.path; s = lambda o: self.r(o if um else [o])
        if "/auth/v1/" in p: return self.r(Q(ADM))
        if "/profiles" in p: return s({"id": ADM, "email": "a@b.invalid", "full_name": "Pessoa", "role": est["papel"], "active": True})
        if "/owners" in p: return s({"id": O, "full_name": "Dona Fictícia", "active": True, "portal_status": "liberado" if est["rapido"] else "pendente", "profile_id": N if est["rapido"] else est.get("normal"), "owner_contacts": None, "lot_owners": [{"valid_to": None, "lots": {"id": "l1", "code": "18C", "active": True}}]})
        self.r([])
    def do_DELETE(self): self.rfile.read(int(self.headers.get("content-length") or 0)); ped.append(("DELETE", self.path, None, "")); self.r({})
    def do_POST(self):
        o = json.loads(self.rfile.read(int(self.headers.get("content-length") or 0)) or b"{}"); p = self.path; ped.append(("POST", p, o, self.headers.get("authorization", "")))
        if "/admin/users" in p: est["email"] = o["email"]; return self.r({**Q(N), "email": o["email"]})
        if "/admin/generate_link" in p: return self.r({**Q(N), "action_link": "http://x", "email_otp": "1", "hashed_token": "f" * 56, "redirect_to": "", "verification_type": "magiclink"})
        if "/verify" in p: est["papel"] = "associado"; return self.r({"access_token": JWT, "refresh_token": "r", "token_type": "bearer", "expires_in": 3600, "expires_at": 4100000000, "user": Q(N)})
        if "permitir_tentativa" in p: return self.r(True)
        if "situacao_acesso" in p: return self.r([{"owner_id": O, "travado": est["rapido"] == "travado", "criado_em": "2026-12-25T12:00:00Z", "ultimo_em": None}] if est["rapido"] else [])
        if "vizinhos" in p: return self.r([V])
        if "criar_acesso" in p or "trocar_pin" in p:
            if est["repetir"]: est["repetir"] -= 1; return self.r({"code": "PIN01", "message": "x"}, 400)
            if not est["criar"]: return self.r({"code": "P0001", "message": "Proprietário inativo."}, 400)
            est["rapido"] = "ativo"; est["pin"] = o["p_pin_hmac"]; return self.r(None)
        if "destravar" in p: est["rapido"] = "ativo"; return self.r(None)
        if "desligar" in p: est["rapido"] = None; return self.r(None)
        if "candidatos" in p: return self.r([O, V] if o["p_lote"].upper().replace(" ", "") == "18C" else [])
        if "rapido_entrar" in p: return self.r({"situacao": "ok", "email": est["email"]} if est["pin"] and o["p_hmacs"].get(O) == est["pin"] and est["rapido"] == "ativo" else {"situacao": "travado" if est["rapido"] == "travado" else "errado"})
        self.r(None)
threading.Thread(target=ThreadingHTTPServer(("127.0.0.1", 4010), H).serve_forever, daemon=True).start(); log = open("/tmp/rapido.log", "w+"); W = "http://127.0.0.1:4018"
srv = subprocess.Popen(["node", "node_modules/next/dist/bin/next", "start", "-p", "4018"], stdout=log, stderr=log, env={**os.environ, "NEXT_PUBLIC_SUPABASE_URL": "http://127.0.0.1:4010", "NEXT_PUBLIC_SUPABASE_ANON_KEY": "x", "SUPABASE_SERVICE_ROLE_KEY": "servico-ficticio", "CPF_HMAC_KEY": K, "NODE_OPTIONS": "--require " + os.path.abspath("tests/cadastro/cloudflare-simulada.cjs")})
res = []
def ok(n, c, x=""): res.append(bool(c)); print("OK  " if c else "ERRO", n, "" if c else str(x)[:300], flush=True)
tem = lambda t: [x for x in ped if t in x[1]]
try:
    for _ in range(60):
        try: urllib.request.urlopen(W + "/login"); break
        except Exception: time.sleep(0.5)
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-proxy-server"])
        def aba(logado):
            c = b.new_context(viewport={"width": 390, "height": 900})
            if logado: c.add_cookies([{"name": "sb-127-auth-token", "value": "base64-" + base64.urlsafe_b64encode(json.dumps({"access_token": JWT, "refresh_token": "r", "token_type": "bearer", "expires_in": 36000, "expires_at": 4100000000, "user": {"id": ADM}}).encode()).decode().rstrip("="), "url": W}])
            c.route("https://challenges.cloudflare.com/**", lambda r: r.fulfill(content_type="application/javascript", body="window.turnstile={render:(e)=>{e.innerHTML='<input type=hidden name=cf-turnstile-response value=BOM>';return 'w'},reset:()=>{},remove:()=>{}};")); return c.new_page()
        def faz(g, rot, just="Não usa e-mail"):
            f = g.locator("form", has=g.get_by_role("button", name=rot, exact=True)); f.locator("[name=justificativa]").fill(just); f.get_by_role("button", name=rot, exact=True).click()
        pin = lambda g: g.locator(".cartao-acesso dd").nth(1).inner_text(); g = aba(True); D = W + f"/proprietarios/{O}"
        est["criar"] = False; g.goto(D); faz(g, "Criar acesso rápido"); g.get_by_text("Proprietário inativo.").wait_for(); ok("banco recusou: mostra o motivo e desfaz o usuário", tem("/admin/users") and any(x[0] == "DELETE" and N in x[1] for x in ped)); est["criar"] = True
        ped.clear(); est["repetir"] = 2; faz(g, "Criar acesso rápido"); g.locator(".cartao-acesso").wait_for(); a = pin(g); c = tem("criar_acesso"); u = tem("/admin/users")[0][2]
        ok("cartão com lote e PIN de 4 números", re.fullmatch(r"\d{4}", a) and g.locator(".cartao-acesso dd").nth(0).inner_text() == "18C", a); ok("PIN igual ao do outro dono: sorteia de novo", len(c) == 3)
        ok("banco recebe só o código do PIN, um para cada dono", c[-1][2]["p_pin_hmac"] == h(O, a) and c[-1][2]["p_vizinhos"] == {V: h(V, a)} and f'"{a}"' not in json.dumps(ped)); ok("conta sem senha e com endereço interno", "password" not in u and u["email"].startswith("rapido-") and u["email"].endswith("@acesso.estanciadalagoa.vercel.app"))
        ok("chave de servidor só para criar a conta", all(("servico-ficticio" in x[3]) == ("/admin/" in x[1]) for x in ped)); g.screenshot(path="/tmp/rapido-admin.png", full_page=True); g.emulate_media(media="print"); ok("impressão: só o cartão", g.locator(".cartao-acesso").is_visible() and not g.get_by_role("button", name="Salvar correção").is_visible()); g.screenshot(path="/tmp/rapido-cartao.png"); g.emulate_media(media="screen")
        g.get_by_text("Esqueceu o PIN").click(); faz(g, "Gerar outro PIN"); g.wait_for_function("a => document.querySelectorAll('.cartao-acesso dd')[1].textContent !== a", arg=a); a2 = pin(g); ok("outro PIN substitui o do cartão", est["pin"] == h(O, a2))
        g.get_by_text("Perdeu o celular").click(); faz(g, "Desligar", "perdeu"); g.get_by_text("Acesso rápido desligado").wait_for(); ok("desligar volta para o começo e some o cartão", g.locator(".cartao-acesso").count() == 0)
        faz(g, "Criar acesso rápido"); g.locator(".cartao-acesso").wait_for(); a3 = pin(g); ok("criar de novo mostra o PIN novo, não o antigo", est["pin"] == h(O, a3))

        m = aba(False); m.goto(W + "/login"); m.get_by_role("link", name="Entrar com lote e PIN").click(); m.wait_for_url("**/acesso-rapido"); m.screenshot(path="/tmp/rapido-entrada.png"); ped.clear()
        def entra(l, q): m.fill("#lote", l); m.fill("#pin", q); m.wait_for_selector("[name=cf-turnstile-response]", state="attached"); m.get_by_role("button", name="Entrar", exact=True).click()
        entra("18C", "12"); m.get_by_text("O PIN tem 4 números").wait_for(); ok("PIN incompleto não conta como erro", not tem("rapido_entrar"))
        errado = "0000"; entra("18C", errado); m.get_by_text("Não foi possível entrar. Confira").wait_for(); ok("PIN errado: recusado sem abrir sessão", not tem("generate_link")); msg = m.locator(".err").inner_text()
        ped.clear(); entra("99Z", errado); m.wait_for_timeout(1200); ok("lote sem acesso: mesma resposta", m.locator(".err").inner_text() == msg and tem("rapido_entrar"))
        est["rapido"] = "travado"; ped.clear(); entra("18C", a3); m.wait_for_timeout(1200); ok("travado: nem o PIN certo entra, e a resposta é a mesma", m.locator(".err").inner_text() == msg and not tem("generate_link"))
        g.goto(D); faz(g, "Destravar", "falei com ela"); g.get_by_text("Acesso destravado").wait_for(); ok("administrador destrava", est["rapido"] == "ativo")
        ped.clear(); entra(" 18 c", a3); m.wait_for_url("**/portal"); ok("lote e PIN certos: abre o portal, com registro de entrada", tem("generate_link")[0][2]["type"] == "magiclink" and tem("/verify")[0][2]["type"] == "magiclink" and {"p_acao": "LOGIN"} in [x[2] for x in ped])
        ok("fica conectado neste aparelho", any("auth-token" in x["name"] and x["expires"] > time.time() + 86400 * 30 for x in m.context.cookies())); m.goto(W + "/acesso-rapido"); ok("já conectado não pede PIN de novo", "/acesso-rapido" not in m.url)
        est["papel"] = "treasurer"; g.goto(D); ok("tesoureiro não abre a tela de acesso rápido", "/painel" in g.url); est.update(papel="admin", rapido=None, normal="outro"); g.goto(D); ok("quem já entra com e-mail não recebe acesso rápido", g.get_by_text("já entra no portal com e-mail").count() == 1 and g.get_by_role("button", name="Criar acesso rápido").count() == 0); b.close()
    log.seek(0); t = log.read(); ok("log sem PIN, lote ou chave", not any(x in t for x in (a, a2, a3, "18C", K)))
finally: srv.kill()
print(f"{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

# Links de e-mail (confirmar, esqueci a senha, nova senha) com Supabase e Cloudflare simulados. Ver tests/cadastro/LEIA-ME.md.
import json, os, subprocess, sys, threading, time, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

UID = "11111111-1111-4111-8111-111111111111"; T = "pkce_" + "a" * 40
modo = {"verify": "ok", "troca": "ok", "envio": 200, "login": "email_not_confirmed"}; pedidos = []
USER = {"id": UID, "aud": "authenticated", "role": "authenticated", "email": "x@exemplo.invalid", "app_metadata": {}, "user_metadata": {}, "created_at": "2026-01-01T00:00:00Z"}
SES = {"access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJleHAiOjQxMDAwMDAwMDAsInN1YiI6IjEifQ.c2ln", "refresh_token": "r", "token_type": "bearer", "expires_in": 3600, "expires_at": 4100000000, "user": USER}

class Falso(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def resp(self, c, o):
        b = json.dumps(o).encode(); self.send_response(c); self.send_header("content-type", "application/json"); self.send_header("content-length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def corpo(self):
        o = json.loads(self.rfile.read(int(self.headers.get("content-length") or 0)) or b"{}"); pedidos.append((self.command, self.path, o)); return o
    def do_GET(self):
        if "/profiles" in self.path: return self.resp(200, [{"role": modo.get("papel", "associado")}])
        if (self.headers.get("authorization") or "").endswith(SES["access_token"]) and not modo.get("logado"): return self.resp(200, USER)
        self.resp(200, {**USER, "id": "outra"}) if modo.get("logado") else self.resp(401, {"code": "no_session", "msg": "x"})
    def do_PUT(self):
        self.corpo()
        self.resp(200, USER) if modo["troca"] == "ok" else self.resp(422, {"code": modo["troca"], "error_code": modo["troca"], "msg": "x"})
    def do_POST(self):
        self.corpo(); p = self.path
        if "/rpc/permitir" in p: return self.resp(200, True)
        if "/verify" in p: return self.resp(200, SES) if modo["verify"] == "ok" else self.resp(403, {"code": "otp_expired", "error_code": "otp_expired", "msg": "x"})
        if "/token" in p: return self.resp(400, {"code": modo["login"], "error_code": modo["login"], "msg": "x"})
        if "/resend" in p or "/recover" in p: return self.resp(modo["envio"], {} if modo["envio"] == 200 else {"code": "over_email_send_rate_limit", "msg": "x"})
        self.resp(200, None)

threading.Thread(target=ThreadingHTTPServer(("127.0.0.1", 4010), Falso).serve_forever, daemon=True).start()
log = open("/tmp/acesso.log", "w+")
srv = subprocess.Popen(["node", "node_modules/next/dist/bin/next", "start", "-p", "4016"], stdout=log, stderr=log, env={**os.environ,
    "NEXT_PUBLIC_SUPABASE_URL": "http://127.0.0.1:4010", "NEXT_PUBLIC_SUPABASE_ANON_KEY": "x", "SUPABASE_SERVICE_ROLE_KEY": "ficticia", "CPF_HMAC_KEY": "ficticia-0123456789-0123456789-0123456789",
    "NODE_OPTIONS": "--require " + os.path.abspath("tests/cadastro/cloudflare-simulada.cjs")})
U = "http://127.0.0.1:4016"; res = []
def ok(n, c): res.append(bool(c)); print("OK  " if c else "ERRO", n)
def espera(pg, t): pg.get_by_text(t).first.wait_for(timeout=8000); return True
def tem(t): return [x for x in pedidos if t in x[1]]
try:
    for _ in range(60):
        try: urllib.request.urlopen(U + "/login"); break
        except Exception: time.sleep(0.5)
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-proxy-server"])
        def abrir(c):
            pedidos.clear(); pg = b.new_page(viewport={"width": 390, "height": 800})
            pg.route("https://challenges.cloudflare.com/**", lambda r: r.fulfill(content_type="application/javascript", body="window.turnstile={render:(e)=>{e.innerHTML='<input type=hidden name=cf-turnstile-response value=BOM>';return 'w'},reset:()=>{},remove:()=>{}};"))
            pg.goto(U + c); return pg
        pg = abrir("/login"); pg.get_by_text("Esqueci minha senha").click(); pg.wait_for_url("**/esqueci-senha"); ok("login leva ao esqueci a senha", True)
        for caminho, rota in [("/esqueci-senha", "/recover"), ("/confirmar", "/resend")]:
            for envio in (200, 429):
                modo["envio"] = envio; pg = abrir(caminho); pg.wait_for_selector("[name=cf-turnstile-response]", state="attached")
                pg.fill("[name=email]", "X@Exemplo.invalid"); pg.click("button[type=submit]")
                ok(f"{caminho} (envio {envio}): mesma resposta, pedido certo", espera(pg, "Confira seu e-mail") and tem(rota)[0][2]["email"] == "x@exemplo.invalid" and len(tem(rota)) == 1)
        modo["envio"] = 200
        pg = abrir(f"/confirmar?token_hash={T}&type=email"); ok("abrir o link não gasta o código", espera(pg, "Clique no botão") and not tem("/verify"))
        pg.get_by_role("button", name="Confirmar meu e-mail").click()
        ok("confirmar: verificado e registrado na auditoria", espera(pg, "E-mail confirmado.") and tem("/verify")[0][2].get("token_hash") == T and tem("/verify")[0][2]["type"] == "email" and tem("registrar_evento")[0][2] == {"p_acao": "EMAIL_CONFIRMADO"})
        ok("confirmar não deixa ninguém logado", not [c for c in pg.context.cookies() if "auth-token" in c["name"]])
        modo["logado"] = True; import base64
        ck = "base64-" + base64.urlsafe_b64encode(json.dumps({**SES, "access_token": SES["access_token"], "user": {**USER, "id": "outra"}}).encode()).decode().rstrip("=")
        def com_outra(c):
            pg = abrir("/confirmar"); pg.context.add_cookies([{"name": "sb-127-auth-token", "value": ck, "url": U}]); pedidos.clear(); pg.goto(U + c); return pg
        def limpo(pg): return not [c for c in pg.context.cookies() if "auth-token" in c["name"] and c["value"]] and [x for x in tem("/logout") if "scope=local" in x[1]] and {"p_acao": "LOGOUT"} in [x[2] for x in tem("registrar_evento")]
        pg = com_outra(f"/confirmar?token_hash={T}"); pg.get_by_role("button", name="Confirmar meu e-mail").click(); ok("confirmar com outra pessoa logada: encerra o acesso do aparelho", espera(pg, "E-mail confirmado.") and limpo(pg))
        pg = com_outra(f"/nova-senha?token_hash={T}"); pg.fill("#senha", "senhaficticia1"); pg.fill("#senha2", "senhaficticia1"); pg.get_by_role("button", name="Salvar senha").click(); pg.wait_for_function("!location.pathname.includes('nova-senha')"); ok("trocar a senha com outra pessoa logada: encerra o acesso do aparelho", limpo(pg))
        modo["verify"] = "x"; pg = com_outra(f"/confirmar?token_hash={T}"); pg.get_by_role("button", name="Confirmar meu e-mail").click(); ok("link vencido não desconecta ninguém", espera(pg, "venceu ou já foi usado") and not tem("/logout")); modo["verify"] = "ok"
        modo["logado"] = False
        modo["verify"] = "x"; pg = abrir(f"/confirmar?token_hash={T}"); pg.get_by_role("button", name="Confirmar meu e-mail").click(); ok("link vencido: oferece outro", espera(pg, "venceu ou já foi usado") and not tem("registrar_evento")); modo["verify"] = "ok"
        pg = abrir("/nova-senha"); ok("nova senha sem link: não abre formulário", espera(pg, "pelo link que enviamos") and pg.locator("form").count() == 0)
        def nova(s1, s2):
            pg = abrir(f"/nova-senha?token_hash={T}&type=recovery"); pg.fill("#senha", s1); pg.fill("#senha2", s2); pg.get_by_role("button", name="Salvar senha").click(); return pg
        pg = nova("curta1", "curta1"); ok("senha curta: recusada sem gastar o link", espera(pg, "pelo menos 8") and not tem("/verify"))
        pg = nova("senhaficticia1", "outrasenha123"); ok("senhas diferentes: recusadas sem gastar o link", espera(pg, "não são iguais") and not tem("/verify"))
        pg = nova("senhaficticia1", "senhaficticia1"); ok("senha trocada: volta ao login", espera(pg, "Senha alterada"))
        ok("troca: código de recuperação, auditoria e sessões encerradas", tem("/verify")[0][2]["type"] == "recovery" and [x for x in pedidos if x[0] == "PUT"][0][2]["password"] == "senhaficticia1" and tem("registrar_evento")[0][2] == {"p_acao": "SENHA_REDEFINIDA"} and "scope=global" in tem("/logout")[0][1])
        modo["verify"] = "x"; pg = nova("senhaficticia1", "senhaficticia1"); ok("link de senha vencido: não troca", espera(pg, "venceu ou já foi usado") and not [x for x in pedidos if x[0] == "PUT"]); modo["verify"] = "ok"
        modo["troca"] = "same_password"; modo["logado"] = True; pg = nova("senhaficticia1", "senhaficticia1"); ok("mesma senha: explica e continua na mesma tela, com o que foi digitado", espera(pg, "Essa já é a sua senha atual") and pg.input_value("#senha") == "senhaficticia1" and not tem("registrar_evento")); pg.screenshot(path="/tmp/nova-senha.png")
        ck = [c for c in pg.context.cookies(U + "/nova-senha") if c["name"] == "link_senha"]; ok("autorização do link: protegida, só nesta página, por 30 minutos", len(ck) == 1 and ck[0]["httpOnly"] and ck[0]["sameSite"] == "Strict" and ck[0]["path"] == "/nova-senha" and 1700 < ck[0]["expires"] - time.time() < 1810 and T not in ck[0]["value"])
        modo["verify"] = "x"; modo["troca"] = "weak_password"; pg.fill("#senha", "outraficticia2"); pg.fill("#senha2", "outraficticia2"); pg.get_by_role("button", name="Salvar senha").click(); ok("senha fraca: também continua na mesma tela, sem usar o link de novo", espera(pg, "fraca ou já vazou") and len(tem("/verify")) == 1)
        pg.reload(); modo["troca"] = "ok"; pg.fill("#senha", "certaficticia3"); pg.fill("#senha2", "certaficticia3"); pg.get_by_role("button", name="Salvar senha").click(); ok("abriu o mesmo link de novo e trocou a senha", espera(pg, "Senha alterada") and len(tem("/verify")) == 1 and [x for x in pedidos if x[0] == "PUT"][-1][2]["password"] == "certaficticia3")
        ok("depois da troca a autorização é apagada", not [c for c in pg.context.cookies(U + "/nova-senha") if c["name"] == "link_senha" and c["value"]])
        pg.goto(U + f"/nova-senha?token_hash={T}"); pg.fill("#senha", "certaficticia4"); pg.fill("#senha2", "certaficticia4"); pg.get_by_role("button", name="Salvar senha").click(); ok("link já usado para trocar não serve outra vez", espera(pg, "venceu ou já foi usado")); modo["verify"] = "ok"; modo["logado"] = False
        pg = nova("lagoa227", "lagoa227"); ok("proprietário: 8 caracteres bastam", espera(pg, "Senha alterada"))
        modo["papel"] = "treasurer"; pg = nova("lagoa227", "lagoa227"); ok("equipe: 8 é pouco, avisa e continua na mesma tela", espera(pg, "pelo menos 10") and pg.get_by_text("10 caracteres ou mais").count() == 1 and not [x for x in pedidos if x[0] == "PUT"])
        pg.fill("#senha", "lagoaazul27"); pg.fill("#senha2", "lagoaazul27"); pg.get_by_role("button", name="Salvar senha").click(); ok("equipe: com 10 ou mais, troca sem pedir outro link", espera(pg, "Senha alterada") and len(tem("/verify")) == 1); modo["papel"] = "associado"
        pg = abrir(f"/nova-senha?token_hash={T}&equipe=1"); ok("link criado para a equipe já mostra a regra de 10", espera(pg, "10 caracteres ou mais"))
        pg = abrir(f"/nova-senha?token_hash={T}"); n = lambda: pg.locator(".regras-senha .ok").count(); a0 = n(); pg.fill("#senha", "abc"); a1 = n(); pg.fill("#senha", "certaficticia3"); pg.fill("#senha2", "certaficticia3"); ok("regras marcadas enquanto digita", (a0, a1, n()) == (0, 1, 4)); pg.get_by_text("Mostrar a senha").click(); ok("mostrar a senha", pg.get_attribute("#senha", "type") == "text")
        pg = abrir("/login"); pg.fill("#email", "x@exemplo.invalid"); pg.fill("#senha", "senhaficticia1"); pg.get_by_role("button", name="Entrar").click(); ok("login sem confirmar: avisa e oferece outro link", espera(pg, "Pedir outro link de confirmação"))
        modo["login"] = "invalid_credentials"; pg = abrir("/login"); pg.fill("#email", "x@exemplo.invalid"); pg.fill("#senha", "errada"); pg.get_by_role("button", name="Entrar").click(); ok("senha errada: mensagem genérica", espera(pg, "E-mail ou senha incorretos") and pg.get_by_text("Pedir outro link").count() == 0)
        pg.screenshot(path="/tmp/login.png"); b.close()
    log.seek(0); t = log.read().lower(); ok("log sem e-mail, senha ou código do link", not any(x in t for x in ["exemplo.invalid", "senhaficticia", T]))
finally: srv.kill()
print(f"{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

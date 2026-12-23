import hashlib, hmac, json, os, subprocess, sys, threading, time, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

CHAVE = "chave-hmac-ficticia-de-teste-0123456789-abcdef"
SERVICO = "servico-ficticio"
UID = "11111111-1111-4111-8111-111111111111"
modo = {"criar": "ok", "rpc": "ok", "limite": True}
pedidos = []

class Falso(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def resp(self, c, o):
        b = json.dumps(o).encode(); self.send_response(c); self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):  # a biblioteca consulta o usuário antes de apagar
        if "/admin/users/" in self.path: return self.resp(200, {"id": UID, "email": "x@exemplo.invalid"})
        self.resp(401, {"code": "no_session", "message": "x"})
    def do_DELETE(self):
        self.rfile.read(int(self.headers.get("content-length") or 0)); pedidos.append(("DELETE", self.path, None, self.headers.get("authorization"))); self.resp(200, {})
    def do_POST(self):
        corpo = json.loads(self.rfile.read(int(self.headers.get("content-length") or 0)) or b"{}")
        pedidos.append(("POST", self.path, corpo, self.headers.get("authorization")))
        if self.path.endswith("/rpc/permitir_tentativa_cadastro"): return self.resp(200, modo["limite"])
        if self.path.endswith("/admin/users"):
            if modo["criar"] == "existe": return self.resp(422, {"code": "email_exists", "error_code": "email_exists", "msg": "x"})
            return self.resp(200, {"id": UID, "email": corpo["email"], "aud": "authenticated", "app_metadata": {}, "user_metadata": {}, "created_at": "2026-01-01T00:00:00Z"})
        if self.path.endswith("/rpc/criar_solicitacao_acesso"):
            if modo["rpc"] == "cpf": return self.resp(409, {"code": "23505", "message": "CPF SECRETO DUPLICADO"})
            if modo["rpc"] == "falha": return self.resp(500, {"code": "XX000", "message": "detalhe interno"})
            return self.resp(200, UID)
        self.resp(200 if self.path.startswith("/auth/v1/resend") else 404, {})

threading.Thread(target=ThreadingHTTPServer(("127.0.0.1", 4010), Falso).serve_forever, daemon=True).start()

def servidor(porta, **extra):
    env = {**os.environ, "NEXT_PUBLIC_SUPABASE_URL": "http://127.0.0.1:4010", "NEXT_PUBLIC_SUPABASE_ANON_KEY": "x",
           "NODE_OPTIONS": "--require " + os.path.abspath("tests/cadastro/cloudflare-simulada.cjs"), **extra}
    log = open(f"/tmp/cadastro-{porta}.log", "w+")
    p = subprocess.Popen(["node", "node_modules/next/dist/bin/next", "start", "-p", str(porta)], env=env, stdout=log, stderr=log)
    for _ in range(60):
        try: urllib.request.urlopen(f"http://127.0.0.1:{porta}/cadastro"); return p, log
        except Exception: time.sleep(0.5)
    raise SystemExit("servidor não subiu")

res = []
def ok(nome, cond): res.append(bool(cond)); print("OK  " if cond else "ERRO", nome)

BASE = dict(nome="Maria Teste da Silva", cpf="529.982.247-25", telefone="(11) 98888-7777", terreno="TESTE-A", email="Maria.Teste@Exemplo.invalid", senha="senhaficticia1", senha2="senhaficticia1")
TOKEN = {"v": "BOM"}
def abrir(b, porta=4011):
    pg = b.new_page(viewport={"width": 390, "height": 900})
    pg.route("https://challenges.cloudflare.com/**", lambda r: r.fulfill(content_type="application/javascript", body="""
      window.__n=0;window.turnstile={render:(e)=>{window.__e=e;e.innerHTML='<input type=hidden name=cf-turnstile-response value="%s">';return 'w'},reset:()=>{if(!window.__e.isConnected)throw new Error("quadro removido");window.__n++},remove:()=>{if(!window.__e.isConnected)throw new Error("quadro removido")}};""" % TOKEN["v"]))
    pg.goto(f"http://127.0.0.1:{porta}/cadastro"); return pg
def preencher(pg, marcar=True, **m):
    pg.wait_for_selector("input[name=cf-turnstile-response]", state="attached")
    for k, v in {**BASE, **m}.items(): pg.fill(f"[name={k}]", v)
    if marcar: pg.check("[name=declaro]")
    pg.click("button[type=submit]")
def espera(pg, t): pg.get_by_text(t).first.wait_for(timeout=8000); return True

a, la = servidor(4011, SUPABASE_SERVICE_ROLE_KEY=SERVICO, CPF_HMAC_KEY=CHAVE)
c, lc = servidor(4012, SUPABASE_SERVICE_ROLE_KEY="", CPF_HMAC_KEY="")
d, ld = servidor(4013, SUPABASE_SERVICE_ROLE_KEY=SERVICO, CPF_HMAC_KEY=CHAVE, VERCEL_ENV="production")
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-proxy-server"])
        for nome, m, msg in [("CPF inválido", dict(cpf="111.111.111-11"), "CPF inválido"), ("dígito errado", dict(cpf="529.982.247-24"), "CPF inválido"),
                             ("senha curta", dict(senha="abc1", senha2="abc1"), "pelo menos 10"), ("senhas diferentes", dict(senha2="outrasenha12"), "não são iguais"),
                             ("nome incompleto", dict(nome="Maria"), "nome completo"), ("telefone", dict(telefone="123"), "DDD")]:
            pg = abrir(b); pedidos.clear(); preencher(pg, **m)
            ok(f"{nome}: recusado sem chamar o banco", espera(pg, msg) and not pedidos); pg.close()
        pg = abrir(b); pedidos.clear(); preencher(pg, marcar=False); ok("sem declaração: recusado", espera(pg, "É preciso declarar") and not pedidos); pg.close()

        pg = abrir(b); pedidos.clear(); preencher(pg); ok("envio válido: recebido, pedindo a confirmação", espera(pg, "Falta confirmar seu e-mail"))
        pg.screenshot(path="/tmp/cadastro-ok.png"); pg.close()
        u = next(x[2] for x in pedidos if x[1].endswith("/admin/users")); s = next(x[2] for x in pedidos if "criar_solicitacao" in x[1]); t = next(x[2] for x in pedidos if "permitir" in x[1])
        ok("CPF só em HMAC, no formato definido", s["p_cpf_hmacs"] == {"1": hmac.new(CHAVE.encode(), b"cpf:52998224725", hashlib.sha256).hexdigest()} and s["p_cpf_last4"] == "4725")
        ok("CPF completo não vai para o banco", "52998224725" not in json.dumps(pedidos) and "529.982" not in json.dumps(pedidos))
        ok("IP não vai para o banco", list(t) == ["p_ip_hash"] and len(t["p_ip_hash"]) == 64)
        ok("sem nome/CPF nos metadados do usuário", set(u) <= {"email", "password", "email_confirm"} and u["email"] == "maria.teste@exemplo.invalid" and u["email_confirm"] is False)
        ok("link de confirmação pedido uma vez, só com o e-mail", [x[2]["email"] for x in pedidos if "/resend" in x[1]] == ["maria.teste@exemplo.invalid"])
        ok("chave de servidor usada só no servidor", all((x[3] == f"Bearer {SERVICO}") == ("/resend" not in x[1]) for x in pedidos))

        modo["criar"] = "existe"; pg = abrir(b); pedidos.clear(); preencher(pg)
        ok("e-mail já cadastrado: mesma tela de sucesso, nada criado", espera(pg, "Solicitação recebida") and not any("criar_solicitacao" in x[1] for x in pedidos)); pg.close(); modo["criar"] = "ok"
        modo["rpc"] = "cpf"; pg = abrir(b); pedidos.clear(); preencher(pg)
        ok("CPF com solicitação aberta: mesma tela e usuário desfeito", espera(pg, "Solicitação recebida") and any(x[0] == "DELETE" and UID in x[1] for x in pedidos) and "SECRETO" not in pg.content()); pg.close()
        modo["rpc"] = "falha"; pg = abrir(b); pedidos.clear(); preencher(pg)
        ok("falha do banco: aviso genérico, usuário desfeito, sem detalhe", espera(pg, "temporariamente indisponível") and any(x[0] == "DELETE" for x in pedidos) and "detalhe interno" not in pg.content())
        ok("campos continuam preenchidos e antirrobô é renovado", pg.input_value("[name=nome]") == BASE["nome"] and pg.evaluate("window.__n") == 1); pg.close(); modo["rpc"] = "ok"
        modo["limite"] = False; pg = abrir(b); pedidos.clear(); preencher(pg)
        ok("limite de tentativas: recusado sem criar usuário", espera(pg, "Muitas tentativas") and not any("/admin/users" in x[1] for x in pedidos)); pg.close(); modo["limite"] = True
        pg = abrir(b); pedidos.clear()
        pg.route("**/cadastro", lambda r: r.fulfill(status=404, headers={"x-nextjs-action-not-found": "1", "content-type": "text/plain"}, body="Server action not found.") if r.request.method == "POST" else r.continue_())
        preencher(pg); ok("página de versão antiga: aviso para atualizar, sem gravar", espera(pg, "A página pode estar desatualizada") and not pedidos)
        pg.unroute("**/cadastro"); pg.get_by_role("button", name="Atualizar a página").click(); ok("botão recarrega o formulário", pg.wait_for_selector("[name=cpf]")); pg.close()
        TOKEN["v"] = "RUIM"; pg = abrir(b); pedidos.clear(); preencher(pg)
        ok("robô: recusado sem chamar o banco", espera(pg, "não é um robô") and not pedidos); pg.close(); TOKEN["v"] = "BOM"
        for porta, nome in [(4012, "sem as variáveis"), (4013, "em produção sem Turnstile real")]:
            pg = abrir(b, porta); ok(f"{nome}: formulário fechado", espera(pg, "temporariamente indisponível") and pg.locator("form").count() == 0); pg.close()
        pg = abrir(b); pg.wait_for_selector("input[name=cf-turnstile-response]", state="attached"); pg.screenshot(path="/tmp/cadastro-form.png", full_page=True); pg.close()
        b.close()
    la.seek(0); txt = la.read()
    ok("log sem CPF, e-mail, senha ou chaves", not any(x in txt.lower() for x in ["52998224725", "529.982", "maria", "senhaficticia", CHAVE, SERVICO]))
finally:
    for x in (a, c, d): x.kill()
print(f"{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

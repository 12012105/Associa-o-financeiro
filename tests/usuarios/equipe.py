# Usuários da equipe num navegador: criar, link de senha, inativar e reativar. Supabase simulado; nada sai da máquina.
import base64, json, os, subprocess, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
U = "00000000-0000-4000-8000-000000000001"; N = "00000000-0000-4000-8000-000000000002"; TK = "f" * 56
P = lambda i, e, n, r, a: {"id": i, "email": e, "full_name": n, "role": r, "active": a, "created_at": "2026-01-01T00:00:00Z"}
base = [P(U, "adm@exemplo.invalid", None, "admin", True), P("t1", "tes@exemplo.invalid", "Tesoureiro Antigo", "treasurer", True), P("l1", "lei@exemplo.invalid", "Leitor Parado", "leitor", False), P("d1", "dono@exemplo.invalid", None, "associado", False), P("d2", "ele@exemplo.invalid", None, "associado", True), P("d3", "rapido-1@x.invalid", "R", "associado", True)]
DONOS = [{"profile_id": "d2", "full_name": "Dono Aprovado", "portal_status": "liberado", "lot_owners": [{"valid_to": None, "lots": {"code": "18X"}}, {"valid_to": "2025-01-01", "lots": {"code": "99Z"}}]}, {"profile_id": "d3", "full_name": "Dona do Cartão", "portal_status": "liberado", "lot_owners": []}]
PEDIDOS = [{"id": "p1", "user_id": "d1", "full_name": "Dono Pendente", "lot_code_informed": "8X", "status": "pendente"}]
papel = ["admin"]; modo = {}; ped = []
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def r(self, o, c=200):
        b = json.dumps(o).encode(); self.send_response(c); self.send_header("content-type", "application/json"); self.send_header("content-length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        if "/auth/v1/user" in self.path: return self.r({"id": U, "aud": "authenticated", "role": "authenticated", "email": "adm@exemplo.invalid", "app_metadata": {}, "user_metadata": {}, "created_at": "2026-01-01T00:00:00Z"})
        if "/owners" in self.path: return self.r(DONOS)
        if "/access_requests" in self.path: return self.r(PEDIDOS)
        eu = {**base[0], "role": papel[0]}
        self.r(((eu if "vnd.pgrst.object" in (self.headers.get("accept") or "") else [eu]) if "id=eq." in self.path else base) if "/profiles" in self.path else [])
    def do_DELETE(self): self.corpo(); self.r({})
    def corpo(self):
        o = json.loads(self.rfile.read(int(self.headers.get("content-length") or 0)) or b"{}"); ped.append((self.command, self.path, o, self.headers.get("authorization", ""))); return o
    def do_POST(self):
        o = self.corpo(); p = self.path
        if "emails_confirmados" in p: return self.r([{"solicitacao": "p1", "confirmado": bool(modo.get("conf"))}])
        if "/admin/users" in p: return self.r({"code": "email_exists", "error_code": "email_exists", "msg": "x"}, 422) if modo.get("existe") else self.r({"id": N, "email": o["email"], "aud": "authenticated", "app_metadata": {}, "user_metadata": {}, "created_at": "2026-01-01T00:00:00Z"})
        if "/admin/generate_link" in p: return self.r({"code": "x", "msg": "x"}, 500) if modo.get("link") else self.r({"id": N, "email": o["email"], "action_link": "http://x", "email_otp": "1", "hashed_token": TK, "redirect_to": "", "verification_type": "recovery"})
        if "alterar_perfil" in p and modo.get("perfil"): return self.r({"code": "P0001", "message": "falhou"}, 400)
        if "autorizar_link" in p: return self.r({"code": "P0001", "message": "O usuário está inativo."}, 400) if modo.get("aut") else self.r("tes@exemplo.invalid")
        self.r(None)
threading.Thread(target=ThreadingHTTPServer(("127.0.0.1", 4010), H).serve_forever, daemon=True).start()
oficial = sys.argv[1:] == ["production"]; sem = sys.argv[1:] == ["sem-chave"]; log = open("/tmp/eq.log", "w+")
srv = subprocess.Popen(["node", "node_modules/next/dist/bin/next", "start", "-p", "4017"], env={**os.environ, "NEXT_PUBLIC_SUPABASE_URL": "http://127.0.0.1:4010", "NEXT_PUBLIC_SUPABASE_ANON_KEY": "x", "VERCEL_ENV": "production" if oficial else "", "SUPABASE_SERVICE_ROLE_KEY": "" if sem else "servidor-ficticia"}, stdout=log, stderr=log)
b64 = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip("=")
exp = int(time.time()) + 3600; tok = b64({"alg": "HS256", "typ": "JWT"}) + "." + b64({"sub": U, "exp": exp, "role": "authenticated"}) + ".x"
ck = "base64-" + b64({"access_token": tok, "refresh_token": "r", "token_type": "bearer", "expires_in": 3600, "expires_at": exp, "user": {"id": U}})
res = []; W = "http://127.0.0.1:4017"
def ok(n, c): res.append(bool(c)); print("OK  " if c else "ERRO", n)
tem = lambda t: [x for x in ped if t in x[1]]
try:
    time.sleep(4)
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-proxy-server"]); c = b.new_context(viewport={"width": 390, "height": 844}); c.add_cookies([{"name": "sb-127-auth-token", "value": ck, "url": W}]); g = c.new_page()
        def nova(nome="Novo Tesoureiro", **m):
            modo.clear(); modo.update(m); ped.clear(); g.goto(W + "/usuarios"); g.fill("#nu-nome", nome); g.fill("#nu-email", "Novo@Exemplo.invalid"); g.select_option("#nu-funcao", "treasurer"); g.fill("#nu-just", "eleito"); g.get_by_role("button", name="Criar e gerar link").click()
        ve = lambda t: g.get_by_text(t).first.wait_for(timeout=8000) or True
        nova()
        if sem: ok("sem a chave: explica e não cria", ve("Falta configurar a chave") and not tem("/admin/"))
        else:
            ok("mostra o link", ve("Link de Novo Tesoureiro pronto")); k = g.get_by_label("Link para criar a senha").input_value()
            ok("link com o endereço certo", k == f"{'https://estanciadalagoa.vercel.app' if oficial else W}/nova-senha?token_hash={TK}&type=recovery&equipe=1"); u = tem("/admin/users")[0]
            ok("conta criada sem senha, com a chave do servidor", u[2]["email"] == "novo@exemplo.invalid" and "password" not in u[2] and u[2]["user_metadata"]["full_name"] == "Novo Tesoureiro" and "servidor-ficticia" in u[3])
            r = tem("alterar_perfil")[0]; ok("função dada com a sessão do administrador", r[2] == {"p_user": N, "p_role": "treasurer", "p_active": True, "p_justificativa": "eleito"} and tok in r[3])
            ok("mensagem pronta para WhatsApp", TK in g.get_by_text("Enviar pelo WhatsApp").get_attribute("href")); g.screenshot(path="/tmp/eq-link.png", full_page=True)
            g2 = c.new_page(); g2.goto(k.replace("https://estanciadalagoa.vercel.app", W)); ok("link abre a tela de criar senha", g2.locator("#senha").count() == 1); g2.close()
            nova(existe=1); ok("e-mail repetido: explica e mantém o que foi digitado", ve("Já existe um login com esse e-mail") and g.input_value("#nu-nome") == "Novo Tesoureiro" and not tem("alterar_perfil"))
            nova(perfil=1); ok("falha na função: desfaz a conta", ve("O usuário não foi criado") and [x for x in ped if x[0] == "DELETE" and N in x[1]] and not tem("generate_link"))
            nova(link=1); ok("falha no link: avisa que a pessoa foi criada", ve("foi criado, mas o link falhou"))
            modo.clear(); ped.clear(); g.goto(W + "/usuarios"); eu = g.get_by_role("region", name="adm@exemplo.invalid"); t = g.get_by_role("region", name="Tesoureiro Antigo"); l = g.get_by_role("region", name="Leitor Parado")
            ok("na própria linha não há botões", eu.locator("form").count() == 0 and eu.get_by_text("Ninguém altera").count() == 1)
            ok("inativo: só reativar, sem link", l.get_by_text("Reativar", exact=True).count() == 1 and l.get_by_text("Inativar", exact=True).count() == 0 and l.get_by_text("Gerar link").count() == 0)
            t.get_by_text("Gerar link de senha").click(); t.get_by_label("Justificativa do link").fill("esqueceu"); t.get_by_role("button", name="Gerar", exact=True).click()
            ok("novo link: autoriza na auditoria antes de gerar", ve("Link de Tesoureiro Antigo pronto") and [i for i, x in enumerate(ped) if "autorizar_link" in x[1]][0] < [i for i, x in enumerate(ped) if "generate_link" in x[1]][0])
            modo["aut"] = 1; ped.clear(); g.goto(W + "/usuarios"); t.get_by_text("Gerar link de senha").click(); t.get_by_label("Justificativa do link").fill("x"); t.get_by_role("button", name="Gerar", exact=True).click(); ok("banco recusou: não gera link", ve("O usuário está inativo.") and not tem("generate_link"))
            modo.clear(); ped.clear(); g.goto(W + "/usuarios"); t.get_by_text("Inativar", exact=True).click(); g.screenshot(path="/tmp/eq.png", full_page=True)
            t.get_by_role("button", name="Inativar usuário").click(); ok("inativar exige justificativa", not tem("alterar_perfil"))
            t.get_by_label("Justificativa para inativar").fill("troca de tesoureiro"); t.get_by_role("button", name="Inativar usuário").click(); ve("Usuário atualizado.")
            ok("inativar: mantém a função e desativa", tem("alterar_perfil")[0][2] == {"p_user": "t1", "p_role": "treasurer", "p_active": False, "p_justificativa": "troca de tesoureiro"})
            ped.clear(); g.goto(W + "/usuarios"); l.get_by_text("Reativar", exact=True).click(); l.get_by_label("Justificativa para reativar").fill("voltou"); l.get_by_role("button", name="Reativar usuário").click(); ve("Usuário atualizado."); ok("reativar", tem("alterar_perfil")[0][2]["p_active"] is True)
            ped.clear(); g.goto(W + "/usuarios"); g.get_by_text("Logins de proprietários (3)").click(); x = lambda n: g.get_by_role("region", name=n)
            ok("proprietário aprovado: nome, terreno atual e situação", (lambda t: "Terreno 18X · ele@exemplo.invalid" in t and "99Z" not in t and "Acesso ao portal: liberado" in t)(x("Dono Aprovado").inner_text()))
            ok("pedido novo: nome e o que falta", (lambda t: "8X (informado)" in t and "Falta a pessoa confirmar o e-mail" in t)(x("Dono Pendente").inner_text()))
            ok("acesso rápido não mostra o e-mail interno", "entra com lote e PIN" in x("Dona do Cartão").inner_text() and "rapido-" not in x("Dona do Cartão").inner_text()); g.screenshot(path="/tmp/eq2.png", full_page=True)
            q = x("Dono Aprovado"); q.get_by_text("Dar função na equipe").click(); q.get_by_label("Justificativa para dar função").fill("eleito"); q.get_by_role("button", name="Salvar função").click(); g.wait_for_timeout(400); ok("função em branco não salva", not tem("alterar_perfil"))
            q.get_by_label("Função", exact=True).select_option("treasurer"); q.get_by_role("button", name="Salvar função").click(); ve("Usuário atualizado."); ok("com função escolhida, salva", tem("alterar_perfil")[0][2] == {"p_user": "d2", "p_role": "treasurer", "p_active": True, "p_justificativa": "eleito"})
            modo["conf"] = 1; g.goto(W + "/usuarios"); g.get_by_text("Logins de proprietários (3)").click(); ok("e-mail confirmado: pede a aprovação", "Aguarda a sua aprovação" in x("Dono Pendente").inner_text()); modo.clear()
            papel[0] = "treasurer"; g.goto(W + "/usuarios"); ok("tesoureiro não abre a tela", "/usuarios" not in g.url)
            log.flush(); s = open("/tmp/eq.log").read(); ok("nada pessoal no log", TK not in s and "exemplo.invalid" not in s.lower())
        b.close()
finally: srv.kill()
print(f"{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

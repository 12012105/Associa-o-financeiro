# Cancelar cobranças e reabrir o mês, no navegador. Login e banco simulados. Precisa do build pronto com a URL http://127.0.0.1:4010.
import base64, json, os, subprocess, sys, threading, time, urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
U = "00000000-0000-4000-8000-000000000001"; ped = []; urls = []; res = []; S = {"papel": "admin", "comp": [], "cob": [], "plano": [], "previa": []}
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def sai(self, r):
        b = json.dumps(r).encode(); self.send_response(200); self.send_header("content-type", "application/json"); self.send_header("content-length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        p = urllib.parse.unquote(self.path); urls.append(p); o = {"id": U, "email": "a@b.invalid", "full_name": "Pessoa Fictícia", "role": S["papel"], "active": True}; um = "vnd.pgrst.object" in (self.headers.get("accept") or "")
        r = [o] if "/profiles" in p or "/owners" in p else []
        if "/auth/v1/user" in p: return self.sai({"id": U, "aud": "authenticated", "role": "authenticated", "email": "a@b.invalid", "app_metadata": {}, "user_metadata": {}, "created_at": "2026-01-01T00:00:00Z"})
        if "/rest/v1/competencias" in p: r = S["comp"]
        if "/rest/v1/cobrancas" in p: r = [c for c in S["cob"] if ("cancelada_em=is.null" not in p or c["situacao"] != "cancelada") and ("cancelada_em=not.is.null" not in p or c["situacao"] == "cancelada")]
        self.sai((r[0] if r else None) if um else r)
    def do_POST(self):
        o = json.loads(self.rfile.read(int(self.headers.get("content-length") or 0)) or b"{}"); n = self.path.split("/")[-1]; ped.append((n, o)); self.sai({"plano_fechamento": S["plano"], "calcular_competencia": S["previa"]}.get(n, 1))
threading.Thread(target=ThreadingHTTPServer(("127.0.0.1", 4010), H).serve_forever, daemon=True).start()
srv = subprocess.Popen(["node", "node_modules/next/dist/bin/next", "start", "-p", "4017"], env={**os.environ, "NEXT_PUBLIC_SUPABASE_URL": "http://127.0.0.1:4010", "NEXT_PUBLIC_SUPABASE_ANON_KEY": "x"}, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)
b64 = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip("=")
exp = int(time.time()) + 3600; tok = b64({"alg": "HS256", "typ": "JWT"}) + "." + b64({"sub": U, "exp": exp, "role": "authenticated"}) + ".x"
ck = "base64-" + b64({"access_token": tok, "refresh_token": "r", "token_type": "bearer", "expires_in": 3600, "expires_at": exp, "user": {"id": U}})
def ok(n, c, x=""): res.append(bool(c)); print("OK  " if c else "ERRO", n, "" if c else x)
def cob(i, sit, mot=None, st="fechada", v="35.00"):
    return {"id": f"c{i}", "codigo_terreno": f"{i}A", "tipo": "mensalidade", "valor": v, "vencimento": "2020-01-15", "situacao": sit, "consumo": None, "meses_cobertos": 1, "competencia_id": "k1", "motivo_cancelamento": mot, "competencias": {"ref": "2020-01-01", "status": st}, "cobranca_responsaveis": [{"owner_id": U, "owners": {"full_name": "Pessoa Fictícia"}}], "pagamentos_informados": []}
try:
    time.sleep(4)
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-proxy-server"]); W = "http://127.0.0.1:4017"
        def pagina(papel):
            S["papel"] = papel; c = b.new_context(viewport={"width": 390, "height": 844}); c.add_cookies([{"name": "sb-127-auth-token", "value": ck, "url": W}, {"name": "uso_equipe", "value": str(int(time.time() * 1000)), "url": W}]); return c.new_page()
        S["comp"] = [{"id": "k1", "ref": "2020-01-01", "status": "fechada", "reaberta_em": None}]
        S["cob"] = [cob(1, "aberta"), cob(2, "aberta"), cob(3, "quitada"), cob(4, "aguardando"), cob(5, "cancelada", "Não contribui")]
        g = pagina("admin"); g.goto(W + "/cobrancas"); cx = g.locator("input[name=cobranca]")
        ok("só cobrança em aberto pode ser marcada", cx.count() == 2, cx.count()); ok("cancelada fora da lista e do total", g.get_by_text("Não contribui").count() == 0 and g.get_by_text("4 cobrança(s)").count() == 1)
        ok("sem marcar, não há botão de cancelar", g.get_by_role("button", name="Cancelar cobrança(s)").count() == 0)
        g.get_by_role("button", name="Marcar todas da lista").click(); g.get_by_role("heading", name="Cancelar 2 cobrança(s)").wait_for(); ok("marcar todas conta certo", True); cx.nth(1).uncheck(); g.get_by_role("heading", name="Cancelar 1 cobrança(s)").wait_for()
        g.screenshot(path="/tmp/t1.png", full_page=True); ped.clear(); ds = []; resp = [False, True]
        g.on("dialog", lambda d: (ds.append(d.message), d.accept() if resp[len(ds) - 1] else d.dismiss()))
        bt = g.get_by_role("button", name="Cancelar cobrança(s)"); bt.click(); g.wait_for_timeout(300); ok("sem justificativa não envia", not ds and not ped)
        g.get_by_label("Justificativa do cancelamento").fill("Cadastro errado"); bt.click(); g.wait_for_timeout(500); ok("desistir na pergunta não cancela", len(ds) == 1 and not [n for n, _ in ped if n == "cancelar_cobrancas"], (ds, ped))
        bt.click(); g.get_by_text("1 cobrança(s) cancelada(s).").wait_for(); e = [o for n, o in ped if n == "cancelar_cobrancas"]; ok("confirmar cancela só a marcada, com o motivo", e == [{"p_cobrancas": ["c1"], "p_justificativa": "Cadastro errado"}], e)
        g.goto(W + "/cobrancas?s=cancelada"); ok("filtro Cancelada mostra o motivo, sem marcação", g.get_by_text("Motivo: Não contribui").count() == 1 and cx.count() == 0)
        for papel in ("treasurer", "auditor"):
            h = pagina(papel); h.goto(W + "/cobrancas"); x = h.locator("input[name=cobranca]").count(); h.goto(W + "/competencias"); ok(f"{papel} não vê cancelar nem reabrir", x == 0 and h.get_by_role("button", name="Reabrir o mês").count() == 0)
        g = pagina("admin"); g.goto(W + "/competencias"); ped.clear(); g.get_by_label("Justificativa da reabertura").fill("Relógio errado"); g.screenshot(path="/tmp/t2.png", full_page=True); g.get_by_role("button", name="Reabrir o mês").click(); g.get_by_text("Mês reaberto. Corrija").wait_for()
        ok("reabrir envia mês e justificativa", ("reabrir_competencia", {"p_comp": "k1", "p_justificativa": "Relógio errado"}) in ped, ped)
        # mês reaberto
        S["comp"] = [{"id": "k1", "ref": "2020-01-01", "status": "em_preparacao", "reaberta_em": "2026-12-25T12:00:00Z"}]
        pl = lambda a, c, s, x, y, i=None: {"acao": a, "codigo": c, "tipo": "mensalidade", "cobranca_id": i or c, "situacao": s, "valor_atual": x, "valor_novo": y}
        S["plano"] = [pl("manter", "1A", "quitada", "35.00", "35.00"), pl("trocar", "2A", "aberta", "140.00", "68.00"), pl("cancelar", "3A", "aberta", "60.00", None), pl("cancelada_antes", "5A", None, "35.00", "35.00", "c5"), pl("trocar", "6A", "quitada", "35.00", "36.00")]
        S["previa"] = [{"lot_id": "l", "codigo": "2A", "tipo": "agua", "valor": "68.00", "consumo": "11000", "meses": 1, "vencimento": "2020-01-15", "owner_ids": [U], "pendencia": None}]
        g.goto(W + "/competencias"); t = " ".join(g.locator("body").inner_text().split()); g.screenshot(path="/tmp/t3.png", full_page=True)
        ok("mostra o que muda, antes e depois", "R$ 140,00 R$ 68,00" in t and "será cancelada" in t, t); ok("avisa a paga que trava o fechamento", "desfaça ou rejeite: 6A mensalidade (quitada)" in t, t)
        ok("total previsto conta mantidas e refeitas", "R$ 139,00" in t, t); ok("mês reaberto não oferece reabrir nem aviso ao grupo", "Reabrir o mês" not in t and "Avisar os proprietários" not in t)
        ped.clear(); g.locator("input[name=refazer]").check(); g.get_by_role("button", name="Fechar e gerar cobranças").click(); g.get_by_text("Competência fechada").wait_for(); e = [o for n, o in ped if n == "fechar_competencia"]
        ok("cancelada só volta se for marcada", e == [{"p_comp": "k1", "p_aceitar_pendencias": False, "p_refazer": ["c5"]}], e)
        h = pagina("treasurer"); h.goto(W + "/competencias"); ok("tesoureiro fecha, mas não gera de novo a cancelada", h.locator("input[name=refazer]").count() == 0 and h.get_by_role("button", name="Fechar e gerar cobranças").count() == 1)
        # portal
        S["cob"] = [cob(1, "aberta", st="em_preparacao"), cob(2, "aberta"), cob(5, "cancelada", "Não contribui")]
        d = pagina("associado"); d.goto(W + "/portal/cobrancas"); t = d.locator("main").inner_text() if d.locator("main").count() else d.locator("body").inner_text(); d.screenshot(path="/tmp/t4.png", full_page=True)
        ok("proprietário vê 'em revisão' e só informa pagamento da outra", "Em revisão" in t and "revisando" in t and d.get_by_role("button", name="Informei o pagamento").count() == 1, t); ok("proprietário vê a cancelada com o motivo", "Cancelada" in t and "Motivo: Não contribui" in t)
        d.goto(W + "/portal"); t = " ".join(d.locator("body").inner_text().split()); ok("cancelada fora da dívida; em revisão não conta como vencida", "R$ 70,00" in t and "R$ 35,00" in t and "2 cobrança(s)" in t, t)
        d.goto(W + "/portal/pendencias"); t = d.locator("body").inner_text(); ok("pendências sem a cancelada", "5A" not in t and "Total pendente" in t)
        d.goto(W + "/portal/extrato"); t = d.locator("body").inner_text(); ok("extrato guarda a cancelada", "5A" in t and "Não contribui" in t)
        g = pagina("admin"); ruim = []
        for r in ("/painel", "/financeiro", "/relatorios?r=proprietario", "/competencias"):
            urls.clear(); g.goto(W + r); q = [u for u in urls if "/rest/v1/cobrancas" in u]
            if not q or any("cancelada_em=is.null" not in u for u in q): ruim.append(r)
        ok("painel, financeiro, relatórios e fechamento ignoram canceladas", not ruim, ruim)
        b.close()
finally: srv.kill()
print(f"{sum(res)} de {len(res)}"); sys.exit(0 if res and all(res) else 1)

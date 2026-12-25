#!/usr/bin/env python3
"""Testes do backup com dados fictícios. Uso: python3 tests/backup/testar.py
Precisa de um Postgres LOCAL (PGTESTE=postgresql://postgres@localhost:5544), age, rclone, pg_dump e, para imitar o R2, o moto.
O "R2" é um servidor S3 local e o "Drive" é uma pasta. Nada sai da máquina."""
import datetime as dt, json, os, shutil, subprocess, sys, tempfile, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import boto3, psycopg

REPO = Path(__file__).resolve().parents[2]; PG = os.environ.get("PGTESTE", "postgresql://postgres@localhost:5544")
W = Path(tempfile.mkdtemp(prefix="bktest_")); DRIVE = W / "drive"; DRIVE.mkdir()
RAIZ = "ASSOCIACAO_ESTANCIA_DA_LAGOA"; T = f"{RAIZ}/02_TESTES"; res = []
def ok(nome, c, extra=""): res.append(bool(c)); print("OK  " if c else "ERRO", nome, "" if c else extra, flush=True)
def sql(b, q):
    with psycopg.connect(f"{PG}/{b}", autocommit=True) as c:
        r = c.execute(q); return r.fetchall() if r.description else None
def banco(nome, cheio=False):
    sql("postgres", f"drop database if exists {nome}"); sql("postgres", f"create database {nome}")
    ar = [REPO / "tests/backup/preparar_banco.sql"]
    if cheio: ar += [REPO / "supabase/migrations/0001_fundacao.sql", *sorted((REPO / "supabase/etapa2-pendente").glob("00*.sql")), REPO / "tests/backup/dados_ficticios.sql"]
    for a in ar: subprocess.run(["psql", "-Xq", "-1", "-v", "ON_ERROR_STOP=1", "-f", str(a), f"{PG}/{nome}"], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
def chave(n):
    p = W / n; subprocess.run(["age-keygen", "-o", str(p)], check=True, capture_output=True)
    return p, subprocess.run(["age-keygen", "-y", str(p)], check=True, capture_output=True, text=True).stdout.strip()

# Storage fictício
ARQ = {"comprovantes-teste/recibo água.pdf": b"%PDF ficticio \x00\xff" * 500, "comprovantes-teste/sub/foto.png": os.urandom(4000)}; VOLTA = {}
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def alvo(self):
        from urllib.parse import unquote; return unquote(self.path).split("/object/")[1].replace("authenticated/", "", 1)
    def do_GET(self):
        b = (VOLTA if self.path.startswith("/novo") else ARQ).get(self.alvo()); self.send_response(200 if b else 404); self.end_headers(); self.wfile.write(b or b"")
    def do_POST(self): VOLTA[self.alvo()] = self.rfile.read(int(self.headers["content-length"])); self.send_response(200); self.end_headers(); self.wfile.write(b"{}")
threading.Thread(target=ThreadingHTTPServer(("127.0.0.1", 4021), H).serve_forever, daemon=True).start()

s3srv = subprocess.Popen([sys.executable, "-m", "moto.server", "-H", "127.0.0.1", "-p", "4020"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
k1, p1 = chave("principal.txt"); k2, p2 = chave("emergencia.txt"); k3, _ = chave("estranha.txt")
base = {**{k: v for k, v in os.environ.items() if k != "AWS_CA_BUNDLE"}, "BACKUP_DB_URL": f"{PG}/bk_origem", "BACKUP_VERIFICA_DB_URL": f"{PG}/bk_verifica", "RESTAURA_DB_URL": f"{PG}/bk_isolado", "AGE_RECIPIENTS": f"{p1} {p2}",
        "BACKUP_DESTINOS": "r2=r2:balde;drive=drive:", "RCLONE_CONFIG": "/dev/null", "RCLONE_CONFIG_R2_TYPE": "s3", "RCLONE_CONFIG_R2_PROVIDER": "Other", "RCLONE_CONFIG_R2_ACCESS_KEY_ID": "x", "RCLONE_CONFIG_R2_SECRET_ACCESS_KEY": "y",
        "RCLONE_CONFIG_R2_ENDPOINT": "http://127.0.0.1:4020", "RCLONE_CONFIG_DRIVE_TYPE": "alias", "RCLONE_CONFIG_DRIVE_REMOTE": str(DRIVE),
        "BACKUP_SUPABASE_URL": "http://127.0.0.1:4021/velho", "BACKUP_SUPABASE_SERVICE_KEY": "k", "RESTAURA_SUPABASE_URL": "http://127.0.0.1:4021/novo", "RESTAURA_SUPABASE_SERVICE_KEY": "k"}
saidas = []
def cmd(*a, novo=True, **e):
    if a[0] == "executar" and novo: banco("bk_verifica")
    r = subprocess.run([sys.executable, str(REPO / "backup/estancia_backup.py"), *a], env={**base, **e}, capture_output=True, text=True); saidas.append(r.stdout + r.stderr); return r
bk = lambda tipo="diario", **e: cmd("executar", "--tipo", tipo, "--ambiente", "testes", **e)
rest = lambda *x, **e: cmd("restaurar", "--ambiente", "testes", "--confirmo", "BANCO-ISOLADO", *x, **e)
def conjuntos(tipo="03_BACKUPS_DIARIOS"):
    s = s3.list_objects_v2(Bucket="balde", Prefix=f"{T}/{tipo}/").get("Contents", []); r2 = {x["Key"].split("/")[-2] for x in s if x["Key"].endswith("manifesto.json")}
    p = DRIVE / T / tipo; return r2, {x.parent.name for x in p.glob("*/manifesto.json")} if p.exists() else set()
try:
    s3 = boto3.client("s3", endpoint_url="http://127.0.0.1:4020", aws_access_key_id="x", aws_secret_access_key="y", region_name="us-east-1")
    for _ in range(40):
        try: s3.create_bucket(Bucket="balde"); break
        except Exception: time.sleep(.5)
    banco("bk_origem", True)
    sql("bk_origem", "insert into storage.objects(bucket_id, name, metadata) values ('comprovantes-teste','recibo água.pdf','{\"mimetype\":\"application/pdf\"}'), ('comprovantes-teste','sub/foto.png','{\"mimetype\":\"image/png\"}')")
    ass = lambda b: sql(b, "select md5(string_agg(md5(a::text),'' order by id)) from audit_log a")[0][0]; antes = ass("bk_origem")

    ok("vigia acusa quando não há backup", cmd("vigiar", "--ambiente", "testes").returncode == 1)
    r = bk(); ok("backup diário aprovado", r.returncode == 0, r.stdout + r.stderr[-1500:]); a, b = conjuntos(); ok("cópia nos dois destinos", len(a) == 1 and a == b)
    ident = next(iter(a), "x"); pasta = DRIVE / T / "03_BACKUPS_DIARIOS" / ident; nomes = sorted(x.name for x in pasta.iterdir())
    ok("quatro componentes, somas e manifesto", len(nomes) == 6 and all(any(c in n for n in nomes) for c in ("banco", "autenticacao", "storage", "migracoes", "SHA256SUMS", "manifesto")), nomes)
    ok("SHA-256 confere pelo comando padrão", subprocess.run(["sha256sum", "-c", "--quiet", "SHA256SUMS"], cwd=pasta).returncode == 0)
    todo = b"".join(x.read_bytes() for x in DRIVE.rglob("*") if x.is_file()); ok("nenhum dado pessoal legível no destino", not any(t.encode() in todo for t in ("Zulmira", "ficticio@", "90000", "$2a$10")))
    m = json.loads((pasta / "manifesto.json").read_text()); ok("manifesto identifica o backup", all(m.get(k) for k in ("id", "projeto_origem", "criado_em", "tipo", "versao_esquema", "integridade")) and m["situacao"] == "aprovado")
    ok("relatório gravado", any((DRIVE / T / "07_RELATORIOS").glob("*_aprovado.md"))); ok("origem não foi alterada", ass("bk_origem") == antes)
    ok("vigia satisfeita com backup recente", cmd("vigiar", "--ambiente", "testes").returncode == 0)
    ok("cada chave abre sozinha", cmd("ensaiar-chaves", "--chave", str(k1), "--chave", str(k2)).returncode == 0); ok("chave estranha não abre", cmd("ensaiar-chaves", "--chave", str(k3)).returncode == 1)
    ok("recusa uma chave só", bk(AGE_RECIPIENTS=p1).returncode == 1)

    banco("bk_isolado"); r = rest("--chave", str(k1), "--de", "r2"); ok("restauração pelo R2, chave principal", r.returncode == 0, r.stdout)
    ok("arquivos do Storage voltaram iguais", VOLTA == ARQ); ok("auditoria restaurada idêntica", ass("bk_isolado") == antes)
    q = lambda b, s: sql(b, s)[0][0]
    ok("senha embaralhada preservada", q("bk_isolado", "select encrypted_password from auth.users where email like 'adm%'").startswith("$2a$10$ficticio"))
    ok("novo usuário ainda ganha perfil (gatilho de auth voltou)", sql("bk_isolado", "insert into auth.users(email) values('novo@exemplo.invalid')") is None and q("bk_isolado", "select count(*) from profiles where email='novo@exemplo.invalid'") == 1)
    r = rest("--chave", str(k1)); ok("recusa restaurar por cima de banco com dados", r.returncode == 1 and "não está vazio" in r.stdout)
    r = rest("--chave", str(k1), RESTAURA_DB_URL="postgresql://postgres.zfvsayvbpgthymmfecxd:x@exemplo.invalid/postgres"); ok("recusa o banco principal", r.returncode == 1 and "banco principal" in r.stdout)
    banco("bk_isolado"); r = rest("--chave", str(k3)); ok("chave errada não restaura", r.returncode == 1 and "com esta chave" in r.stdout and q("bk_isolado", "select count(*) from auth.users") == 0)
    r = cmd("restaurar", "--ambiente", "testes", "--chave", str(k1)); ok("exige confirmação escrita", r.returncode == 1)
    alvo = next(pasta.glob("*_banco*")); bom = alvo.read_bytes(); alvo.write_bytes(bom[:-1] + bytes([bom[-1] ^ 1]))
    r = rest("--chave", str(k2), "--de", "drive"); ok("arquivo corrompido é detectado", r.returncode == 1 and "SHA-256 não confere" in r.stdout); alvo.write_bytes(bom)
    r = rest("--chave", str(k2), "--de", "drive"); ok("restauração pelo Drive, chave de emergência", r.returncode == 0, r.stdout)

    r = bk(BACKUP_DESTINOS="drive=drive:"); ok("um destino só: recusa sem autorização explícita", r.returncode == 1 and "dois destinos" in r.stdout)
    guarda = DRIVE; r = bk(BACKUP_DESTINOS="drive=drive:", BACKUP_DESTINO_UNICO="sim", RCLONE_CONFIG_DRIVE_REMOTE=str(W / "so_drive")); ok("um destino só, autorizado: funciona e deixa registrado", r.returncode == 0 and "[NÃO CONFIGURADA] Segunda cópia" in r.stdout, r.stdout)
    n0 = conjuntos()
    r = bk(BACKUP_DB_URL="postgresql://postgres:senhaSecreta99@127.0.0.1:1/x"); ok("falha de conexão: avisa, nada novo é enviado", r.returncode == 1 and "conectar ao banco de origem" in r.stdout and conjuntos() == n0)
    r = bk(RCLONE_CONFIG_DRIVE_REMOTE="/proc/nao-pode"); a, b = conjuntos(); ok("falha no Drive: R2 recebe, resultado é falha, retenção não roda", r.returncode == 1 and len(a) == 2 and len(b) == 1 and "NÃO APLICADA" in r.stdout, r.stdout)
    r = bk(BACKUP_VERIFICA_DB_URL=f"{PG}/bk_origem"); ok("recusa usar a origem como banco de teste", r.returncode == 1 and "RECUSADO" in r.stdout)
    r = bk(BACKUP_DB_URL="postgresql://postgres.zfvsayvbpgthymmfecxd:x@exemplo.invalid/postgres"); ok("não mistura produção com testes", r.returncode == 1 and "não corresponde" in r.stdout)

    # o Supabase da nuvem ganha colunas que o banco descartável ainda não tem
    pausa = {"BACKUP_DESTINOS": "drive=drive:", "BACKUP_DESTINO_UNICO": "sim", "RCLONE_CONFIG_DRIVE_REMOTE": str(W / "coluna")}
    sql("bk_origem", "alter table auth.users add column coluna_nova text"); r = bk(**pausa); ok("coluna nova do Supabase, vazia: backup continua aprovado", r.returncode == 0, r.stdout)
    sql("bk_origem", "update auth.users set coluna_nova = 'conteudo-novo' where email like 'adm%'"); r = bk(**pausa); ok("coluna nova COM conteúdo: falha e diz qual é, sem perder em silêncio", r.returncode == 1 and "auth.users.coluna_nova" in r.stdout and "conteudo-novo" not in r.stdout, r.stdout)
    sql("bk_origem", "alter table auth.users drop column coluna_nova")

    # retenção: 40 dias de conjuntos antigos copiados para os dois destinos
    agora = dt.datetime.now(dt.timezone.utc)
    def velho(dias, so_drive=False, situacao="aprovado"):
        d = agora - dt.timedelta(days=dias); i = f"estancia_{d:%Y%m%dT%H%M%SZ}_diario_{dias:08x}"; man = {**m, "id": i, "criado_em": d.isoformat(), "situacao": situacao, "auditoria": m["auditoria"]}; corpo = json.dumps(man).encode()
        p = DRIVE / T / "03_BACKUPS_DIARIOS" / i; p.mkdir(); (p / "manifesto.json").write_bytes(corpo)
        if not so_drive: s3.put_object(Bucket="balde", Key=f"{T}/03_BACKUPS_DIARIOS/{i}/manifesto.json", Body=corpo)
        return i
    ids = {d: velho(d) for d in (5, 20, 29, 31, 35, 40)}; so = velho(50, so_drive=True)
    r = bk(); a, b = conjuntos(); ok("retenção mantém o mínimo mesmo vencido", r.returncode == 0 and ids[31] in a and ids[35] in b, r.stdout)
    ok("retenção apaga só o que venceu", ids[40] not in a | b and so not in b and {ids[5], ids[20], ids[29]} <= (a & b), (sorted(a), sorted(b)))
    r = bk("semanal"); r2 = bk("mensal"); ok("semanal e mensal em pastas próprias", r.returncode == r2.returncode == 0 and len(conjuntos("04_BACKUPS_SEMANAIS")[0]) == 1 and len(conjuntos("05_BACKUPS_MENSAIS")[1]) == 1)
    for d in (60, 70, 80, 90, 95, 97, 98, 99): velho(d)
    antes_n = conjuntos(); sql("bk_origem", "insert into audit_log(action) values ('NOVO')"); r = bk(RCLONE_CONFIG_DRIVE_REMOTE="/proc/nao-pode"); a, b = conjuntos(); ok("com falha, nada é apagado", antes_n[0] <= a and antes_n[1] == b)
    ok("registro novo na auditoria não é alarme", bk().returncode == 0)

    sql("bk_origem", "set session_replication_role = replica; update audit_log set details = '{\"n\":999}' where id = (select min(id) from audit_log)"); velho(100)
    r = bk(); a, b = conjuntos(); ok("adulteração da auditoria antiga: alerta e suspende a retenção", r.returncode == 1 and "[ALERTA] Auditoria" in r.stdout and "SUSPENSA" in r.stdout and any("00000064" in x for x in a), r.stdout)
    sql("bk_origem", "set session_replication_role = replica; delete from cobranca_responsaveis where cobranca_id = (select id from cobrancas order by id limit 1)"); r = bk(); ok("vínculo quebrado na origem gera alerta", r.returncode == 1 and "[ALERTA] Regras financeiras" in r.stdout)
    futuro = (agora + dt.timedelta(days=3)).isoformat(); ok("vigia acusa backup velho", cmd("vigiar", "--ambiente", "testes", BACKUP_AGORA=futuro).returncode == 1)
    s = "\n".join(saidas); ok("registro público sem dados pessoais nem segredos", not any(t in s for t in ("Zulmira", "ficticio@", "senhaSecreta99", "Traceback", "$2a$", "AGE-SECRET", "exemplo.invalid")), [t for t in ("Zulmira", "ficticio@", "senhaSecreta99", "Traceback") if t in s])
finally:
    s3srv.kill()
    for n in ("bk_origem", "bk_verifica", "bk_isolado"): sql("postgres", f"drop database if exists {n} with (force)")
    shutil.rmtree(W, ignore_errors=True)
print(f"{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

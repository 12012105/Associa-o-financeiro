#!/usr/bin/env python3
"""Ciclo completo com Supabase de verdade (banco, login, arquivos e API), só com dados fictícios. Roda no GitHub Actions.
Origem A  ->  backup  ->  R2 e Drive de mentira  ->  Supabase B, vazio e isolado  ->  login, permissões e arquivos."""
import json, os, secrets, subprocess, sys, tempfile, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path
import boto3, psycopg

REPO = Path(__file__).resolve().parents[2]; W = Path(tempfile.mkdtemp(prefix="ens_")); res = []
def ok(nome, c, extra=""): res.append(bool(c)); print("OK  " if c else "ERRO", nome, "" if c else str(extra)[:1500], flush=True)
def sobe(nome, porta):
    r = subprocess.run(["bash", str(REPO / "backup/banco_descartavel.sh"), str(W / nome), str(porta), "completo"], capture_output=True, text=True)
    e = dict(x.split("=", 1) for x in r.stdout.splitlines() if "=" in x)
    if "DB_URL" not in e: print("ERRO subir Supabase", r.stdout[-500:], r.stderr[-2500:]); sys.exit(1)
    e["DB_URL"] += "?sslmode=disable"; return e
def http(m, url, chave, corpo=None, token=None, tipo="application/json", extra=None):
    b = corpo if isinstance(corpo, bytes) or corpo is None else json.dumps(corpo).encode()
    q = urllib.request.Request(url, data=b, method=m, headers={"apikey": chave, "Authorization": f"Bearer {token or chave}", "Content-Type": tipo, **(extra or {})})
    try:
        with urllib.request.urlopen(q, timeout=60) as r: t = r.read(); return r.status, t
    except urllib.error.HTTPError as e: return e.code, e.read()
def sql(u, q, *a):
    with psycopg.connect(u, autocommit=True) as c: r = c.execute(q, a or None); return r.fetchall() if r.description else None

A = sobe("origem", 17322); senhas = {k: secrets.token_urlsafe(18) for k in "abc"}
E = {"a": "adm.ficticio@exemplo.invalid", "b": "tes.ficticio@exemplo.invalid", "c": "dono.ficticio@exemplo.invalid"}
def arquivo(u, p):
    r = subprocess.run(["psql", "-Xq", "-1", "-v", "ON_ERROR_STOP=1", "-f", str(p), u], capture_output=True, text=True)
    if r.returncode: print("ERRO em", p.name, r.stderr[-1500:]); sys.exit(1)
for f in [REPO / "supabase/migrations/0001_fundacao.sql", *sorted((REPO / "supabase/etapa2-pendente").glob("00*.sql"))]: arquivo(A["DB_URL"], f)
for k, m in E.items():
    s, t = http("POST", A["API_URL"] + "/auth/v1/admin/users", A["SERVICE_ROLE_KEY"], {"id": f"00000000-0000-4000-8000-00000000000{k}", "email": m, "password": senhas[k], "email_confirm": True})
    if s >= 300: print("ERRO criar usuário", s, t[:300]); sys.exit(1)
arquivo(A["DB_URL"], REPO / "tests/backup/dados_ficticios.sql")
ARQ = {"recibo agua (1).pdf": b"%PDF ficticio " * 900, "sub/foto.png": os.urandom(5000)}
for n, b in ARQ.items():
    s, t = http("POST", f"{A['API_URL']}/storage/v1/object/comprovantes-teste/{urllib.parse.quote(n)}", A["SERVICE_ROLE_KEY"], b, tipo="application/octet-stream")
    if s >= 300: ok(f"envio do arquivo fictício {n!r}", False, t)

subprocess.Popen([sys.executable, "-m", "moto.server", "-H", "127.0.0.1", "-p", "4020"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
s3 = boto3.client("s3", endpoint_url="http://127.0.0.1:4020", aws_access_key_id="x", aws_secret_access_key="y", region_name="us-east-1")
for _ in range(60):
    try: s3.create_bucket(Bucket="balde"); break
    except Exception: time.sleep(.5)
pub = []
for n in ("principal", "emergencia"):
    subprocess.run(["age-keygen", "-o", str(W / n)], check=True, capture_output=True); pub.append(subprocess.run(["age-keygen", "-y", str(W / n)], check=True, capture_output=True, text=True).stdout.strip())
(W / "drive").mkdir()
env = {**os.environ, "BACKUP_DB_URL": A["DB_URL"], "AGE_RECIPIENTS": " ".join(pub), "BACKUP_DESTINOS": "r2=r2:balde;drive=drive:", "RCLONE_CONFIG": "/dev/null", "RCLONE_CONFIG_R2_TYPE": "s3", "RCLONE_CONFIG_R2_PROVIDER": "Other",
       "RCLONE_CONFIG_R2_ACCESS_KEY_ID": "x", "RCLONE_CONFIG_R2_SECRET_ACCESS_KEY": "y", "RCLONE_CONFIG_R2_ENDPOINT": "http://127.0.0.1:4020", "RCLONE_CONFIG_DRIVE_TYPE": "alias", "RCLONE_CONFIG_DRIVE_REMOTE": str(W / "drive"),
       "BACKUP_SUPABASE_URL": A["API_URL"], "BACKUP_SUPABASE_SERVICE_KEY": A["SERVICE_ROLE_KEY"], "GITHUB_STEP_SUMMARY": ""}
def detalhe():  # os dados são fictícios: aqui pode abrir o registro criptografado para mostrar a causa
    for p in sorted((W / "drive").rglob("*_detalhes.log.age"))[-1:]:
        return subprocess.run(["age", "-d", "-i", str(W / "principal"), str(p)], capture_output=True, text=True).stdout[-2500:]
    return ""
# Acesso rápido (0024) com o login de verdade: conta sem senha, sessão aberta só pelo servidor, e desligar corta na hora.
em = "rapido-00000000@acesso.estanciadalagoa.vercel.app"; s, t = http("POST", A["API_URL"] + "/auth/v1/admin/users", A["SERVICE_ROLE_KEY"], {"email": em, "email_confirm": True, "user_metadata": {"full_name": "Dona Ficticia"}}); ru = json.loads(t).get("id", "") if s < 300 else ""
ok("acesso rápido: conta interna criada", s < 300, t)
dono = sql(A["DB_URL"], "with o as (insert into public.owners (full_name) values ('Dona Ficticia Rapida') returning id), l as (insert into public.lots (code, owner_id, owner_since) select 'RAP1', id, '2000-01-01' from o returning id) insert into public.lot_owners (lot_id, owner_id, valid_from) select l.id, o.id, '2000-01-01' from l, o returning owner_id")[0][0]
def adm(q, *a):
    with psycopg.connect(A["DB_URL"]) as c: c.execute("select set_config('request.jwt.claims', %s, true)", (json.dumps({"sub": "00000000-0000-4000-8000-00000000000a", "role": "authenticated"}),)); c.execute("set local role authenticated"); c.execute(q, a)
adm("select public.criar_acesso_rapido(%s, %s, %s, '{}', 'ensaio')", dono, ru, "1" * 64); R = lambda n, b: http("POST", A["API_URL"] + "/rest/v1/rpc/" + n, A["SERVICE_ROLE_KEY"], b)
s, t = R("acesso_rapido_candidatos", {"p_lote": "rap 1"}); s2, t2 = R("acesso_rapido_entrar", {"p_lote": "rap 1", "p_hmacs": {str(dono): "1" * 64}}); ok("acesso rápido: servidor confere o PIN", json.loads(t) == [str(dono)] and json.loads(t2) == {"situacao": "ok", "email": em}, (t, t2))
s, t = http("POST", A["API_URL"] + "/rest/v1/rpc/acesso_rapido_entrar", A["ANON_KEY"], {"p_lote": "RAP1", "p_hmacs": {}}); ok("acesso rápido: visitante não chama o banco direto", s in (401, 403, 404), (s, t))
s, t = http("POST", A["API_URL"] + "/auth/v1/admin/generate_link", A["SERVICE_ROLE_KEY"], {"type": "magiclink", "email": em}); s2, t2 = http("POST", A["API_URL"] + "/auth/v1/verify", A["ANON_KEY"], {"type": "magiclink", "token_hash": json.loads(t).get("hashed_token")}); tk = json.loads(t2).get("access_token"); ok("acesso rápido: sessão aberta", s < 300 and s2 < 300 and tk, (t[:300], t2[:300]))
v = lambda: [x["full_name"] for x in json.loads(http("GET", A["API_URL"] + "/rest/v1/owners?select=full_name", A["ANON_KEY"], token=tk)[1])]; antes = v(); adm("select public.desligar_acesso_rapido(%s, 'ensaio')", dono); ok("acesso rápido: vê só o próprio cadastro e, desligado, nada", antes == ["Dona Ficticia Rapida"] and v() == [], antes)

# O Supabase da nuvem costuma estar mais novo que o banco descartável e já vem com as permissões padrão retiradas. Imita isso na origem.
nuvem = A["DB_URL"].replace("//postgres:", "//supabase_admin:")
print("colunas de storage.buckets aqui:", [x[0] for x in sql(nuvem, "select attname::text from pg_attribute where attrelid = 'storage.buckets'::regclass and attnum > 0 and not attisdropped order by 1")])
sql(nuvem, "alter table storage.buckets add column if not exists versioning_status text, add column if not exists lifecycle_configuration jsonb, add column if not exists lifecycle_configuration_generation uuid, add column coluna_nova text; alter table auth.users add column coluna_nova text")
for x in ("tables", "sequences", "functions"): sql(A["DB_URL"], f"alter default privileges in schema public revoke all on {x} from anon, authenticated, service_role")
prog = [sys.executable, str(REPO / "backup/estancia_backup.py")]
t0 = time.time(); r = subprocess.run([*prog, "executar", "--tipo", "diario", "--ambiente", "testes"], env=env, capture_output=True, text=True)
ok("backup de um Supabase real, com restauração conferida", r.returncode == 0, r.stdout + r.stderr[-300:] + detalhe()); print(f"tempo do backup: {time.time() - t0:.0f} s")
if r.returncode: sys.exit(1)
B = sobe("isolado", 18322)
env2 = {**env, "RESTAURA_DB_URL": B["DB_URL"], "RESTAURA_SUPABASE_URL": B["API_URL"], "RESTAURA_SUPABASE_SERVICE_KEY": B["SERVICE_ROLE_KEY"]}
t0 = time.time(); r = subprocess.run([*prog, "restaurar", "--ambiente", "testes", "--de", "drive", "--chave", str(W / "emergencia"), "--confirmo", "BANCO-ISOLADO"], env=env2, capture_output=True, text=True)
ok("restauração em Supabase novo, com a chave de emergência", r.returncode == 0, r.stdout + r.stderr[-300:] + detalhe()); print(f"tempo da restauração: {time.time() - t0:.0f} s")
api, anon = B["API_URL"], B["ANON_KEY"]
def entrar(k, senha=None):
    s, t = http("POST", api + "/auth/v1/token?grant_type=password", anon, {"email": E[k], "password": senha or senhas[k]}); return json.loads(t).get("access_token") if s == 200 else None
tk = {k: entrar(k) for k in E}; ok("login com a MESMA senha de antes (administrador, tesoureiro e proprietário)", all(tk.values()), {k: bool(v) for k, v in tk.items()})
ok("senha errada continua recusada", entrar("a", "outra-senha") is None)
if all(tk.values()):
    ler = lambda tab, t=None: (lambda s, b: len(json.loads(b)) if s == 200 else 0)(*http("GET", f"{api}/rest/v1/{tab}?select=*&limit=1000", anon, token=t))
    ok("anônimo não lê nada", sum(ler(x) for x in ("owners", "lots", "cobrancas", "audit_log", "profiles")) == 0)
    tot = sql(B["DB_URL"], "select count(*) from cobrancas")[0][0]; do = sql(B["DB_URL"], "select count(*) from cobranca_responsaveis where owner_id = '00000000-0000-4000-8000-0000000000d1'")[0][0]
    ok("administrador lê todas as cobranças; proprietário só as dele", ler("cobrancas", tk["a"]) == tot and ler("cobrancas", tk["c"]) == do and 0 < do < tot, (tot, do, ler("cobrancas", tk["a"]), ler("cobrancas", tk["c"])))
    # Cancelamento e reabertura (0025) pela API de verdade, com os mesmos filtros das telas.
    q = lambda f, t: json.loads(http("GET", f"{api}/rest/v1/cobrancas?select=id,competencia_id,motivo_cancelamento,competencias!inner(ref,status)&{f}", anon, token=t)[1]); rpc = lambda n, b, t: http("POST", f"{api}/rest/v1/rpc/{n}", anon, b, token=t)
    ab = q("cancelada_em=is.null&situacao=eq.aberta&competencias.status=eq.fechada&competencias.ref=eq.2031-12-01&limit=2", tk["a"]) or q("cancelada_em=is.null&situacao=eq.aberta&competencias.status=eq.fechada&limit=2", tk["a"]); c0 = len(q("cancelada_em=not.is.null", tk["a"])); alvo = {"p_cobrancas": [x["id"] for x in ab], "p_justificativa": "ensaio"}
    s1, _ = rpc("cancelar_cobrancas", alvo, tk["b"]); s2, t2 = rpc("cancelar_cobrancas", alvo, tk["a"]); s3, _ = rpc("cancelar_cobrancas", alvo, None)
    ok("cancelar pela API: só o administrador, e as telas separam as canceladas", c0 == 1 and s1 >= 400 and s3 >= 400 and s2 == 200 and len(q("cancelada_em=not.is.null", tk["a"])) == 3, (c0, s1, s2, t2[:200], s3))
    ult = sql(B["DB_URL"], "select id::text from competencias order by ref desc limit 1")[0][0]; s1, _ = rpc("reabrir_competencia", {"p_comp": ult, "p_justificativa": "ensaio"}, tk["b"]); s2, t2 = rpc("reabrir_competencia", {"p_comp": ult, "p_justificativa": "ensaio"}, tk["a"])
    ok("reabrir pela API: só o administrador", s1 >= 400 and s2 in (200, 204) and all(x["competencias"]["status"] == "em_preparacao" for x in q(f"competencia_id=eq.{ult}", tk["a"])), (s1, s2, t2[:200]))
    s, _ = http("PATCH", f"{api}/rest/v1/owners?id=eq.00000000-0000-4000-8000-0000000000d1", anon, {"full_name": "X"}, token=tk["b"]); ok("gravação direta continua bloqueada", s >= 400 or sql(B["DB_URL"], "select full_name from owners where id = '00000000-0000-4000-8000-0000000000d1'")[0][0] != "X", s)
    n0 = sql(B["DB_URL"], "select max(id) from audit_log")[0][0]
    s, t = http("POST", api + "/rest/v1/rpc/cadastrar_terreno", anon, {"p_code": "DEPOIS-1", "p_description": "criado no sistema restaurado"}, token=tk["a"]); n1 = sql(B["DB_URL"], "select max(id) from audit_log")[0][0]
    ok("o sistema restaurado continua trabalhando e auditando, sem repetir número", s == 200 and n1 > n0, (s, t[:300], n0, n1))
iguais = all(http("GET", f"{api}/storage/v1/object/authenticated/comprovantes-teste/{urllib.parse.quote(n)}", B["SERVICE_ROLE_KEY"])[1] == b for n, b in ARQ.items()); ok("arquivos do Storage iguais", iguais)
s, t = http("POST", api + "/auth/v1/admin/users", B["SERVICE_ROLE_KEY"], {"email": "novo.ficticio@exemplo.invalid", "password": secrets.token_urlsafe(18), "email_confirm": True}); ok("novo usuário ganha perfil inativo", s < 300 and sql(B["DB_URL"], "select active from profiles where email = 'novo.ficticio@exemplo.invalid'") == [(False,)], t[:300])
print(f"{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

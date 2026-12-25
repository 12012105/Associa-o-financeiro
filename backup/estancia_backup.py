#!/usr/bin/env python3
"""Backup e restauração do sistema da Associação Estância da Lagoa.

Comandos: executar | restaurar | vigiar | ensaiar-chaves   (veja docs/backup/)

Regras deste arquivo:
- O banco de origem só é LIDO, numa transação somente leitura.
- Nada pessoal ou secreto vai para a saída padrão: o registro do GitHub pode ser público.
  Os detalhes técnicos ficam num arquivo criptografado junto com o relatório.
- A restauração recusa o banco principal e recusa qualquer banco que já tenha tabelas.
- Um conjunto só vale como backup quando o manifesto diz "aprovado", e o manifesto é o último arquivo enviado.
"""
from __future__ import annotations

import argparse, datetime as dt, hashlib, json, os, re, shutil, subprocess, sys, tarfile, tempfile, urllib.parse, urllib.request, uuid
from pathlib import Path

import psycopg

PROJETO_PRINCIPAL = "zfvsayvbpgthymmfecxd"  # nunca é destino de restauração
RAIZ = "ASSOCIACAO_ESTANCIA_DA_LAGOA"
PASTA_TIPO = {"diario": "03_BACKUPS_DIARIOS", "semanal": "04_BACKUPS_SEMANAIS", "mensal": "05_BACKUPS_MENSAIS"}
RETENCAO_DIAS = {"diario": 30, "semanal": 12 * 7, "mensal": 366}
MINIMO_GUARDADO = {"diario": 7, "semanal": 4, "mensal": 3}  # nunca apaga abaixo disto, mesmo vencido
COMPONENTES = {"banco": "BANCO_DE_DADOS", "autenticacao": "AUTENTICACAO", "storage": "ARQUIVOS_STORAGE", "migracoes": "MIGRACOES"}
PASTAS = ["01_PRODUCAO/" + p for p in COMPONENTES.values()] + ["02_TESTES", *PASTA_TIPO.values(), "06_RESTAURACOES_TESTES", "07_RELATORIOS"]
# Sessões e códigos temporários não entram: são acessos vivos e não servem depois de restaurar.
TABELAS_AUTH = ["users", "identities", "mfa_factors", "mfa_challenges", "audit_log_entries"]
AQUI = Path(__file__).resolve().parent


class Falha(Exception):
    """Mensagem segura para aparecer em registro público."""


class Diario:
    """Mostra só frases fixas; o detalhe técnico vai para um arquivo que depois é criptografado."""

    def __init__(self, arquivo: Path):
        self.arquivo = arquivo
        self.passos: list[tuple[str, str]] = []

    def diz(self, texto: str):
        print(texto, flush=True)
        self.detalhe(texto)

    def detalhe(self, texto: str):
        with self.arquivo.open("a", encoding="utf-8") as f:
            f.write(f"{agora():%H:%M:%S} {texto}\n")

    def passo(self, nome: str, situacao: str):
        self.passos.append((nome, situacao))
        self.diz(f"[{situacao}] {nome}")


def agora() -> dt.datetime:
    fixo = os.environ.get("BACKUP_AGORA")  # só para testar a retenção
    return dt.datetime.fromisoformat(fixo) if fixo else dt.datetime.now(dt.timezone.utc)


def exigir(nome: str) -> str:
    v = os.environ.get(nome, "").strip()
    if not v:
        raise Falha(f"Falta a configuração {nome}.")
    return v


def rodar(d: Diario, args: list[str], erro: str, *, env: dict | None = None, entrada: str | None = None, tempo: int = 1800) -> str:
    """Executa sem mostrar saída. Senhas vão por ambiente, nunca por argumento."""
    try:
        r = subprocess.run(args, capture_output=True, text=True, input=entrada, timeout=tempo, env={**os.environ, **(env or {})})
    except subprocess.TimeoutExpired:
        raise Falha(f"{erro} (tempo esgotado)") from None
    if r.stderr:
        d.detalhe(f"{args[0]}: {r.stderr[-4000:]}")
    if r.returncode:
        # Só nomes de estrutura podem aparecer no registro público; o resto do erro pode ter dado pessoal.
        falta = re.search(r'ERROR:\s+((?:column|relation|type|schema|role|extension) "[\w.]+"(?: of relation "[\w.]+")? does not exist)', r.stderr or "")
        raise Falha(f"{erro} (código {r.returncode}{': ' + falta.group(1) if falta else ''})")
    return r.stdout


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        for bloco in iter(lambda: f.read(1 << 20), b""):
            h.update(bloco)
    return h.hexdigest()


# ------------------------------------------------------------------ banco

def ambiente_pg(url: str) -> dict:
    u = urllib.parse.urlsplit(url)
    q = urllib.parse.parse_qs(u.query)
    env = {"PGHOST": q.get("host", [u.hostname or ""])[0], "PGPORT": str(u.port or q.get("port", ["5432"])[0]),
           "PGUSER": urllib.parse.unquote(u.username or "postgres"), "PGPASSWORD": urllib.parse.unquote(u.password or ""),
           "PGDATABASE": u.path.lstrip("/") or "postgres", "PGCONNECT_TIMEOUT": "20", "PGTZ": "UTC"}
    if "sslmode" in q:
        env["PGSSLMODE"] = q["sslmode"][0]
    return env


def conectar(url: str, erro: str, d: Diario) -> psycopg.Connection:
    e = ambiente_pg(url)
    try:
        return psycopg.connect(host=e["PGHOST"], port=e["PGPORT"], user=e["PGUSER"], password=e["PGPASSWORD"], dbname=e["PGDATABASE"],
                               connect_timeout=20, sslmode=e.get("PGSSLMODE", "prefer"), autocommit=True, prepare_threshold=None)
    except psycopg.Error as x:
        d.detalhe(f"conexão: {x}")
        raise Falha(erro) from None


def fixar_formato(c: psycopg.Connection):
    # Sem isto a mesma data vira textos diferentes em bancos com fusos diferentes, e a assinatura não bate.
    for k, v in {"timezone": "UTC", "datestyle": "ISO, YMD", "intervalstyle": "postgres", "extra_float_digits": "1", "bytea_output": "hex",
                 "statement_timeout": "0", "search_path": ""}.items():
        c.execute("select set_config(%s, %s, false)", (k, v))


def tabelas(c) -> dict[str, list[str]]:
    r = c.execute("""
      select n.nspname, c.relname, array_agg(a.attname::text order by a.attname) from pg_catalog.pg_class c
      join pg_catalog.pg_namespace n on n.oid = c.relnamespace join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped and a.attgenerated = ''
      where c.relkind = 'r' and (n.nspname = 'public' or (n.nspname = 'auth' and c.relname = any(%s))
        or (n.nspname = 'storage' and c.relname = 'buckets') or (n.nspname = 'supabase_migrations' and c.relname = 'schema_migrations'))
      group by 1, 2 order by 1, 2""", (TABELAS_AUTH,)).fetchall()
    return {f"{s}.{t}": cols for s, t, cols in r}


def so_colunas_usadas(c, mapa: dict[str, list[str]]) -> dict[str, list[str]]:
    """As tabelas auth e storage são do Supabase, que cria colunas novas sem avisar. As que estão vazias em todas as
    linhas não levam informação nenhuma, e exigir que existam no destino faria o backup falhar à toa."""
    out = dict(mapa)
    for t, cols in mapa.items():
        if t.startswith(("auth.", "storage.")):
            n = c.execute(f"select {', '.join(f'count({aspas(x)})' for x in cols)} from {aspas(t)}").fetchone()
            out[t] = [x for x, q in zip(cols, n) if q] or [x for x in cols if x == "id"]
    return out


def adaptar_colunas(texto: str, destino: dict[str, list[str]]) -> str:
    """Retira do texto as colunas que o destino não tem, só quando estão vazias em todas as linhas. Se houver conteúdo, falha."""
    out, linhas = [], iter(texto.split("\n"))
    for x in linhas:
        m = re.fullmatch(r"COPY (\S+) \((.*)\) FROM stdin;", x)
        if not m:
            out.append(x)
            continue
        tabela, cols = m.group(1).replace('"', ""), [k.strip().strip('"') for k in m.group(2).split(",")]
        dados = []
        for y in linhas:
            if y == "\\.":
                break
            dados.append(y.split("\t"))
        tem = destino.get(tabela, [])
        fora = [i for i, k in enumerate(cols) if k not in tem]
        for i in fora:
            if any(v[i] != "\\N" for v in dados):
                raise Falha(f"O banco de destino é mais antigo que a origem: falta {tabela}.{cols[i]}, que tem conteúdo. Atualize a versão do Supabase do destino.")
        if not dados:
            continue
        fica = [i for i in range(len(cols)) if i not in fora]
        out += [f"COPY {m.group(1)} ({', '.join(aspas(cols[i]) for i in fica)}) FROM stdin;", *("\t".join(v[i] for i in fica) for v in dados), "\\."]
    return "\n".join(out)


def aspas(nome: str) -> str:
    return ".".join('"' + p.replace('"', '""') + '"' for p in nome.split("."))


def assinar_dados(c, mapa: dict[str, list[str]]) -> dict[str, dict]:
    out = {}
    for t, cols in mapa.items():
        linha = "row(" + ", ".join(aspas(x) for x in cols) + ")::text"
        n, h = c.execute(f"select count(*), coalesce(pg_catalog.md5(string_agg(m, '' order by m collate \"C\")), '-') from (select pg_catalog.md5({linha}) m from {aspas(t)}) z").fetchone()
        out[t] = {"linhas": n, "md5": h, "colunas": cols}
    return out


def assinar_estrutura(c) -> dict[str, str]:
    r = c.execute((AQUI / "sql" / "estrutura.sql").read_text(encoding="utf-8")).fetchall()
    return {tipo: f"{n}:{h}" for tipo, n, h in r}


def conferencias(c) -> dict[str, str]:
    """Totais e regras do negócio. Nomes iniciados por 'zero:' precisam valer 0."""
    out = {}
    for bloco in (AQUI / "sql" / "conferencias.sql").read_text(encoding="utf-8").split("\n-- @@ ")[1:]:
        nome, consulta = bloco.split("\n", 1)
        out[nome.strip()] = str(c.execute(consulta.strip().rstrip(";")).fetchone()[0])
    return out


def trilha(c, ate: int | None = None, cols: list[str] | None = None) -> dict:
    """Impressão digital da auditoria até um registro. Se o passado mudar, a impressão muda.
    As colunas ficam gravadas, para uma coluna nova no futuro não virar alarme falso."""
    cols = cols or tabelas(c)["public.audit_log"]
    linha = "row(" + ", ".join(aspas(x) for x in cols) + ")::text"
    cond = "" if ate is None else f"where id <= {int(ate)}"
    m, n, h = c.execute(f"select coalesce(max(id), 0), count(*), coalesce(pg_catalog.md5(string_agg(pg_catalog.md5({linha}), '' order by id)), '-') from public.audit_log {cond}").fetchone()
    return {"ultimo_id": m, "linhas": n, "md5": h, "colunas": cols}


def ddl_externa(c) -> str:
    """Gatilhos e políticas nossos que vivem em auth/storage. O pg_dump de 'public' não os traz."""
    gat = c.execute("""select pg_catalog.pg_get_triggerdef(t.oid) from pg_catalog.pg_trigger t join pg_catalog.pg_class r on r.oid = t.tgrelid
      join pg_catalog.pg_namespace n on n.oid = r.relnamespace join pg_catalog.pg_proc p on p.oid = t.tgfoid join pg_catalog.pg_namespace pn on pn.oid = p.pronamespace
      where not t.tgisinternal and n.nspname in ('auth', 'storage') and pn.nspname = 'public' order by 1""").fetchall()
    pol = c.execute("""select format('create policy %%I on %%I.%%I as %%s for %%s to %%s%%s%%s', policyname, schemaname, tablename, permissive, cmd,
        array_to_string(array(select quote_ident(x) from unnest(roles) x), ', '), case when qual is null then '' else ' using (' || qual || ')' end,
        case when with_check is null then '' else ' with check (' || with_check || ')' end)
      from pg_catalog.pg_policies where schemaname in ('auth', 'storage') order by 1""".replace("%%", "%")).fetchall()
    return "".join(x[0] + ";\n" for x in [*gat, *pol])


def exportar(url: str, pasta: Path, d: Diario, anterior: dict | None) -> dict:
    """Tudo sai do mesmo instante: a transação exporta um 'retrato' e cada pg_dump usa esse retrato."""
    env = ambiente_pg(url)
    with conectar(url, "Não foi possível conectar ao banco de origem.", d) as c:
        fixar_formato(c)
        c.execute("begin isolation level repeatable read read only")
        retrato = c.execute("select pg_catalog.pg_export_snapshot()").fetchone()[0]
        mapa = tabelas(c)
        if "public.audit_log" not in mapa or "auth.users" not in mapa:
            raise Falha("O banco de origem não tem a estrutura esperada.")
        comum = ["pg_dump", "--no-password", f"--snapshot={retrato}", "--no-owner"]
        esquemas = ["--schema=public"] + (["--schema=supabase_migrations"] if any(t.startswith("supabase_migrations.") for t in mapa) else [])
        rodar(d, [*comum, "-Fc", *esquemas, "-f", str(pasta / "banco.dump")], "Falha ao exportar o banco.", env=env)
        fora = [f"--table={t}" for t in mapa if t.startswith(("auth.", "storage."))]
        rodar(d, [*comum, "-Fc", "--data-only", *fora, "-f", str(pasta / "autenticacao.dump")], "Falha ao exportar os usuários.", env=env)
        (pasta / "externos.sql").write_text(ddl_externa(c), encoding="utf-8")
        info = {
            "dados": assinar_dados(c, so_colunas_usadas(c, mapa)), "estrutura": assinar_estrutura(c), "conferencias": conferencias(c), "auditoria": trilha(c),
            "postgres": c.execute("select current_setting('server_version')").fetchone()[0],
            "extensoes": [r[0] for r in c.execute("select extname::text from pg_catalog.pg_extension order by 1").fetchall()],
            "arquivos_storage": c.execute("select count(*) from storage.objects").fetchone()[0] if c.execute("select to_regclass('storage.objects')").fetchone()[0] else 0,
        }
        m = info["dados"].get("supabase_migrations.schema_migrations")
        info["versao_esquema"] = (c.execute("select max(version) from supabase_migrations.schema_migrations").fetchone()[0] if m else None) or "sem-historico"
        info["auditoria_reconferida"] = trilha(c, anterior["ultimo_id"], anterior["colunas"]) if anterior else None
        info["objetos"] = [list(r) for r in c.execute("select bucket_id::text, name::text, coalesce(metadata->>'mimetype', 'application/octet-stream') from storage.objects order by 1, 2").fetchall()] if info["arquivos_storage"] else []
        c.execute("rollback")
    return info


def recusar_destino(url: str, origem: str | None = None):
    if PROJETO_PRINCIPAL in url:
        raise Falha("RECUSADO: o destino é o banco principal.")
    a, b = ambiente_pg(url), ambiente_pg(origem) if origem else {}
    if origem and all(a[k] == b[k] for k in ("PGHOST", "PGPORT", "PGDATABASE", "PGUSER")):
        raise Falha("RECUSADO: o destino é igual à origem.")


def restaurar_banco(url: str, pasta: Path, d: Diario):
    env = ambiente_pg(url)
    with conectar(url, "Não foi possível conectar ao banco de destino.", d) as c:
        n = c.execute("select count(*) from pg_catalog.pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace").fetchone()[0]
        if n:
            raise Falha("RECUSADO: o banco de destino não está vazio.")
        u = c.execute("select count(*) from auth.users").fetchone()[0] if c.execute("select to_regclass('auth.users')").fetchone()[0] else 0
        if u:
            raise Falha("RECUSADO: o destino já tem usuários.")
        if c.execute("select to_regclass('storage.buckets')").fetchone()[0] and c.execute("select count(*) from storage.buckets").fetchone()[0]:
            raise Falha("RECUSADO: o destino já tem baldes de arquivos.")
        if c.execute("select to_regclass('supabase_migrations.schema_migrations')").fetchone()[0] and not c.execute("select count(*) from supabase_migrations.schema_migrations").fetchone()[0]:
            c.execute("drop schema supabase_migrations cascade")  # criado vazio pela ferramenta do Supabase; o backup traz o verdadeiro
        # Um projeto Supabase novo dá acesso total a anon e authenticated em toda tabela criada. Sem retirar isso antes,
        # as tabelas restauradas ficariam MAIS abertas que as originais. No fim, o backup devolve o padrão que a origem tinha.
        for tipo in ("tables", "sequences", "functions"):
            c.execute(f"alter default privileges in schema public revoke all on {tipo} from anon, authenticated, service_role")
        existentes = tabelas(c)
    # O esquema public já existe no destino, e as permissões padrão do supabase_admin não são nossas para refazer.
    lista = rodar(d, ["pg_restore", "-l", str(pasta / "banco.dump")], "Backup do banco ilegível.").splitlines()
    fica = [x for x in lista if not re.search(r" SCHEMA - public | COMMENT - SCHEMA public | DEFAULT ACL .* supabase_admin$", x)]
    toc = pasta / "lista.toc"
    toc.write_text("\n".join(fica) + "\n", encoding="utf-8")
    base = ["pg_restore", "--no-password", "--no-owner", "--exit-on-error", "--single-transaction", "-d", env["PGDATABASE"]]
    rodar(d, [*base, "--section=pre-data", "-L", str(toc), str(pasta / "banco.dump")], "Falha ao recriar a estrutura.", env=env)
    # Gatilhos desligados: com eles ligados a auditoria seria gerada de novo, em dobro.
    # O comando vai dentro da sessão (e não como opção de conexão) porque é assim que o Supabase o aceita.
    usuarios = rodar(d, ["pg_restore", "--no-owner", "--data-only", "-f", "-", str(pasta / "autenticacao.dump")], "Backup dos usuários ilegível.")
    usuarios = adaptar_colunas(usuarios, existentes)
    dados = rodar(d, ["pg_restore", "--no-owner", "--section=data", "-L", str(toc), "-f", "-", str(pasta / "banco.dump")], "Backup dos dados ilegível.")
    psql = ["psql", "-X", "-q", "-v", "ON_ERROR_STOP=1", "--single-transaction", "-f", "-"]
    rodar(d, psql, "Falha ao restaurar usuários e dados.", env=env, entrada="set session_replication_role = replica;\n" + usuarios + "\n" + dados)
    rodar(d, [*base, "--section=post-data", "-L", str(toc), str(pasta / "banco.dump")], "Falha ao recriar índices, gatilhos e políticas.", env=env)
    ext = (pasta / "externos.sql").read_text(encoding="utf-8")
    if ext.strip():
        rodar(d, psql, "Falha ao recriar os gatilhos de usuários.", env=env, entrada=ext)


def comparar(url: str, info: dict, d: Diario) -> list[str]:
    """Lista de diferenças entre o que foi copiado e o que está no banco restaurado. Vazia = idêntico."""
    dif = []
    with conectar(url, "Não foi possível conferir o banco restaurado.", d) as c:
        fixar_formato(c)
        achado = assinar_dados(c, {t: v["colunas"] for t, v in info["dados"].items()})
        for t, v in info["dados"].items():
            if achado[t]["linhas"] != v["linhas"]:
                dif.append(f"quantidade em {t}")
            elif achado[t]["md5"] != v["md5"]:
                dif.append(f"conteúdo de {t}")
        est = assinar_estrutura(c)
        dif += [f"estrutura: {k}" for k in sorted(set(est) | set(info["estrutura"])) if est.get(k) != info["estrutura"].get(k)]
        conf = conferencias(c)
        dif += [f"conferência: {k}" for k in info["conferencias"] if conf.get(k) != info["conferencias"][k]]
        if trilha(c) != info["auditoria"]:
            dif.append("trilha de auditoria")
        desligados = c.execute("select count(*) from pg_catalog.pg_trigger t join pg_catalog.pg_class r on r.oid = t.tgrelid where r.relnamespace = 'public'::regnamespace and t.tgenabled = 'D'").fetchone()[0]
        if desligados:
            dif.append("gatilhos desligados")
        try:
            c.execute("begin")
            c.execute("update public.audit_log set action = action where id = (select min(id) from public.audit_log)")
            if c.execute("select count(*) from public.audit_log").fetchone()[0]:
                dif.append("a auditoria aceitou alteração")
        except psycopg.Error:
            pass  # recusado, como deve ser
        finally:
            c.execute("rollback")
    return dif


# ------------------------------------------------------------------ arquivos do Storage

def http(metodo: str, url: str, chave: str, dados: bytes | None = None, tipo: str | None = None) -> bytes:
    cab = {"Authorization": f"Bearer {chave}", "apikey": chave}
    if tipo:
        cab["Content-Type"] = tipo
    with urllib.request.urlopen(urllib.request.Request(url, data=dados, method=metodo, headers=cab), timeout=120) as r:
        return r.read()


def baixar_storage(objetos: list, pasta: Path, d: Diario) -> dict[str, str]:
    raiz = pasta / "arquivos"
    raiz.mkdir()
    if not objetos:
        return {}
    base, chave = exigir("BACKUP_SUPABASE_URL").rstrip("/"), exigir("BACKUP_SUPABASE_SERVICE_KEY")
    soma = {}
    for i, (balde, nome, tipo) in enumerate(objetos):
        try:
            b = http("GET", f"{base}/storage/v1/object/authenticated/{urllib.parse.quote(balde)}/{urllib.parse.quote(nome)}", chave)
        except Exception as x:
            d.detalhe(f"storage {balde}/{nome}: {x}")
            raise Falha(f"Falha ao baixar o arquivo {i + 1} de {len(objetos)} do Storage.") from None
        (raiz / f"{i:06d}").write_bytes(b)
        soma[f"{i:06d}"] = hashlib.sha256(b).hexdigest()
    (raiz / "indice.json").write_text(json.dumps([{"arquivo": f"{i:06d}", "balde": o[0], "nome": o[1], "tipo": o[2], "sha256": soma[f"{i:06d}"]} for i, o in enumerate(objetos)], ensure_ascii=False), encoding="utf-8")
    return soma


def devolver_storage(pasta: Path, d: Diario) -> int:
    ind = pasta / "arquivos" / "indice.json"
    if not ind.exists():
        return 0
    base, chave = exigir("RESTAURA_SUPABASE_URL").rstrip("/"), exigir("RESTAURA_SUPABASE_SERVICE_KEY")
    if PROJETO_PRINCIPAL in base:
        raise Falha("RECUSADO: o destino dos arquivos é o projeto principal.")
    itens = json.loads(ind.read_text(encoding="utf-8"))
    for n, o in enumerate(itens, 1):
        b = (pasta / "arquivos" / o["arquivo"]).read_bytes()
        alvo = f"{urllib.parse.quote(o['balde'])}/{urllib.parse.quote(o['nome'])}"
        try:
            http("POST", f"{base}/storage/v1/object/{alvo}", chave, b, o["tipo"])
            volta = http("GET", f"{base}/storage/v1/object/authenticated/{alvo}", chave)
        except Exception as x:
            d.detalhe(f"storage {alvo}: {x}")
            raise Falha(f"Falha ao devolver o arquivo {n} de {len(itens)}.") from None
        if hashlib.sha256(volta).hexdigest() != o["sha256"]:
            raise Falha(f"O arquivo {n} de {len(itens)} voltou diferente.")
    return len(itens)


# ------------------------------------------------------------------ criptografia e destinos

def empacotar(origens: list[Path], destino: Path):
    with tarfile.open(destino, "w:gz") as t:
        for p in origens:
            t.add(p, arcname=p.name)


def cifrar(entrada: Path, saida: Path, d: Diario):
    chaves = [x for x in re.split(r"[\s,]+", exigir("AGE_RECIPIENTS")) if x]
    if len(set(chaves)) < 2 or not all(re.fullmatch(r"age1[0-9a-z]{58}", x) for x in chaves):
        raise Falha("AGE_RECIPIENTS precisa de duas chaves públicas diferentes: a principal e a de emergência.")
    rodar(d, ["age", *sum((["-r", x] for x in chaves), []), "-o", str(saida), str(entrada)], "Falha ao criptografar.")


def decifrar(entrada: Path, saida: Path, chave: Path, d: Diario):
    rodar(d, ["age", "-d", "-i", str(chave), "-o", str(saida), str(entrada)], "Não foi possível abrir o backup com esta chave.")


def destinos() -> dict[str, str]:
    """BACKUP_DESTINOS='r2=r2:balde;drive=drive:' — nomes de remotos do rclone, configurados por variáveis RCLONE_CONFIG_*."""
    out = {}
    for p in exigir("BACKUP_DESTINOS").split(";"):
        nome, _, remoto = p.strip().partition("=")
        if nome and remoto:
            out[nome] = remoto.rstrip("/") + ("" if remoto.endswith(":") else "/") + RAIZ
    if not out or (len(out) < 2 and os.environ.get("BACKUP_DESTINO_UNICO") != "sim"):
        raise Falha("São necessários dois destinos independentes (ou BACKUP_DESTINO_UNICO=sim, assumindo o risco).")
    return out


RCLONE = ["rclone", "--retries", "3", "--low-level-retries", "5", "--contimeout", "20s", "--timeout", "120s", "-q"]


def existe(d: Diario, caminho: str) -> list[dict]:
    r = subprocess.run([*RCLONE, "lsjson", "-R", "--files-only", caminho], capture_output=True, text=True, timeout=600)
    if r.returncode in (3, 4) or "not found" in r.stderr.lower():
        return []
    if r.returncode:
        d.detalhe(f"lsjson: {r.stderr[-2000:]}")
        raise Falha("Não foi possível listar o destino.")
    return json.loads(r.stdout or "[]")


def enviar_e_conferir(d: Diario, local: Path, remoto: str, tmp: Path):
    rodar(d, [*RCLONE, "copyto", str(local), remoto], "Falha no envio.")
    volta = tmp / ("volta_" + uuid.uuid4().hex)
    rodar(d, [*RCLONE, "copyto", remoto, str(volta)], "Falha ao reler a cópia enviada.")
    igual = sha256(volta) == sha256(local)
    volta.unlink()
    if not igual:
        raise Falha("A cópia enviada não confere com a original.")


def base_do_ambiente(raiz: str, ambiente: str, tipo: str) -> str:
    return f"{raiz}/{PASTA_TIPO[tipo]}" if ambiente == "producao" else f"{raiz}/02_TESTES/{PASTA_TIPO[tipo]}"


def manifestos(d: Diario, pasta: str, tmp: Path) -> list[dict]:
    out = []
    for f in existe(d, pasta):
        if f["Path"].endswith("/manifesto.json"):
            p = tmp / ("man_" + uuid.uuid4().hex)
            rodar(d, [*RCLONE, "copyto", f"{pasta}/{f['Path']}", str(p)], "Falha ao ler um manifesto.")
            try:
                m = json.loads(p.read_text(encoding="utf-8"))
                if m.get("id") == f["Path"].split("/")[-2]:
                    out.append(m)
            except ValueError:
                d.detalhe(f"manifesto ilegível: {f['Path']}")
            p.unlink()
    return sorted(out, key=lambda m: m["criado_em"])


def aprovado(m: dict) -> bool:
    return m.get("situacao") == "aprovado"


def aplicar_retencao(d: Diario, raizes: dict[str, str], ambiente: str, tipo: str, id_atual: str, tmp: Path) -> int:
    """Só apaga o que venceu, e só quando o backup atual está aprovado em TODOS os destinos.
    Mantém sempre um mínimo de conjuntos aprovados que existem nos dois lugares."""
    por_destino = {n: manifestos(d, base_do_ambiente(r, ambiente, tipo), tmp) for n, r in raizes.items()}
    bons = [set(m["id"] for m in ms if aprovado(m)) for ms in por_destino.values()]
    nos_dois = set.intersection(*bons)
    if id_atual not in nos_dois:
        raise Falha("Retenção cancelada: o backup atual não está confirmado em todos os destinos.")
    ordem = [m["id"] for m in next(iter(por_destino.values())) if m["id"] in nos_dois]
    protegidos = set(ordem[-MINIMO_GUARDADO[tipo]:]) | {id_atual}
    limite = agora() - dt.timedelta(days=RETENCAO_DIAS[tipo])
    apagados = 0
    for n, ms in por_destino.items():
        for m in ms:
            if m["id"] in protegidos or dt.datetime.fromisoformat(m["criado_em"]) >= limite:
                continue
            if not re.fullmatch(r"[a-z0-9]+_\d{8}T\d{6}Z_(diario|semanal|mensal)_[0-9a-f]{8}", m["id"]):
                continue
            rodar(d, [*RCLONE, "purge", f"{base_do_ambiente(raizes[n], ambiente, tipo)}/{m['id']}"], "Falha ao apagar um backup vencido.")
            apagados += 1
    return apagados


# ------------------------------------------------------------------ comandos

def relatorio(titulo: str, situacao: str, d: Diario, linhas: list[str]) -> str:
    return "\n".join([f"# {titulo}", "", f"**Resultado: {situacao.upper()}**", "", *[f"- {x}" for x in linhas], "", "| Etapa | Situação |", "|---|---|", *[f"| {n} | {s} |" for n, s in d.passos], ""])


def publicar_resumo(d: Diario, titulo: str, situacao: str):
    """Resumo visível no GitHub: só etapas e situações, sem quantidades nem nomes."""
    p = os.environ.get("GITHUB_STEP_SUMMARY")
    if p:
        with open(p, "a", encoding="utf-8") as f:
            f.write(relatorio(titulo, situacao, d, []))


def executar(a) -> int:
    tmp = Path(tempfile.mkdtemp(prefix="bk_"))
    os.chmod(tmp, 0o700)
    d = Diario(tmp / "detalhes.log")
    momento = agora()
    ident = f"estancia_{momento:%Y%m%dT%H%M%SZ}_{a.tipo}_{uuid.uuid4().hex[:8]}"
    d.diz(f"Backup {a.tipo} ({a.ambiente}) {ident}")
    falhas: list[str] = []
    raizes: dict[str, str] = {}
    man: dict = {}
    try:
        origem, verifica = exigir("BACKUP_DB_URL"), exigir("BACKUP_VERIFICA_DB_URL")
        if (PROJETO_PRINCIPAL in origem) != (a.ambiente == "producao"):
            raise Falha("O ambiente informado não corresponde ao banco de origem.")
        recusar_destino(verifica, origem)
        raizes = destinos()
        cifrar(AQUI / "estancia_backup.py", tmp / "teste.age", d)  # confere as chaves antes de começar

        # último backup aprovado: serve para provar que a auditoria antiga não mudou
        anterior = None
        for r in raizes.values():
            try:
                bons = [m for t in PASTA_TIPO for m in manifestos(d, base_do_ambiente(r, a.ambiente, t), tmp) if aprovado(m)]
                anterior = max(bons, key=lambda m: m["criado_em"], default=None)
                break
            except Falha:
                continue

        bruto = tmp / "bruto"
        bruto.mkdir()
        info = exportar(origem, bruto, d, anterior["auditoria"] if anterior else None)
        d.passo("Exportar banco e usuários", "OK")
        soma = baixar_storage(info.pop("objetos"), bruto, d)
        d.passo("Copiar arquivos do Storage", "OK" if soma else "OK (não há arquivos)")

        alerta_auditoria = False
        rec = info.pop("auditoria_reconferida")
        if anterior:
            alerta_auditoria = rec != anterior["auditoria"]
            d.passo("Auditoria antiga continua igual", "ALERTA" if alerta_auditoria else "OK")
        else:
            d.passo("Auditoria antiga continua igual", "PRIMEIRA CÓPIA")

        restaurar_banco(verifica, bruto, d)
        d.passo("Restaurar no banco descartável", "OK")
        dif = comparar(verifica, info, d)
        for x in dif:
            d.detalhe("diferença: " + x)
        nao_zero = [k for k, v in info["conferencias"].items() if k.startswith("zero:") and v != "0"]
        for x in nao_zero:
            d.detalhe("regra quebrada na origem: " + x)
        d.passo("Cópia restaurada idêntica à origem", "FALHA" if dif else "OK")
        d.passo("Regras financeiras e vínculos", "ALERTA" if nao_zero else "OK")
        if dif:
            raise Falha("A cópia restaurada não é idêntica. O backup foi descartado.")

        # componentes
        partes = tmp / "partes"
        partes.mkdir()
        mig = bruto / "migracoes"
        mig.mkdir()
        repo = AQUI.parent
        for sub in ("supabase", "docs"):
            if (repo / sub).is_dir():
                shutil.copytree(repo / sub, mig / sub)
        if (repo / ".git").exists():
            rodar(d, ["git", "-c", f"safe.directory={repo}", "-C", str(repo), "bundle", "create", str(mig / "codigo-e-historico.bundle"), "--all"], "Falha ao copiar o código.")
        conteudo = {"banco": [bruto / "banco.dump", bruto / "externos.sql"], "autenticacao": [bruto / "autenticacao.dump"], "storage": [bruto / "arquivos"], "migracoes": [mig]}
        (bruto / "conferencia.json").write_text(json.dumps(info, ensure_ascii=False), encoding="utf-8")
        conteudo["banco"].append(bruto / "conferencia.json")
        arquivos = {}
        for nome, orig in conteudo.items():
            pac = tmp / f"{nome}.tar.gz"
            empacotar(orig, pac)
            fim = partes / f"{ident}_{nome}.tar.gz.age"
            cifrar(pac, fim, d)
            pac.unlink()
            arquivos[nome] = {"arquivo": fim.name, "bytes": fim.stat().st_size, "sha256": sha256(fim)}
        d.passo("Criptografar e calcular SHA-256", "OK")

        man = {"id": ident, "projeto_origem": PROJETO_PRINCIPAL if a.ambiente == "producao" else "testes", "ambiente": a.ambiente, "tipo": a.tipo, "criado_em": momento.isoformat(),
               "versao_esquema": info["versao_esquema"], "postgres": info["postgres"], "extensoes": info["extensoes"], "commit": os.environ.get("GITHUB_SHA", ""),
               "situacao": "aprovado", "integridade": "restaurado em banco descartável e comparado: idêntico", "auditoria": info["auditoria"], "alerta_auditoria": alerta_auditoria,
               "regras_quebradas": nao_zero, "linhas": {t: v["linhas"] for t, v in info["dados"].items()}, "arquivos_storage": len(soma), "arquivos": arquivos}
        mf = tmp / "manifesto.json"
        mf.write_text(json.dumps(man, ensure_ascii=False, indent=1), encoding="utf-8")
        somas = tmp / "SHA256SUMS"
        somas.write_text("".join(f"{v['sha256']}  {v['arquivo']}\n" for v in arquivos.values()), encoding="utf-8")

        for nome, raiz in raizes.items():
            alvo = f"{base_do_ambiente(raiz, a.ambiente, a.tipo)}/{ident}"
            try:
                for v in arquivos.values():
                    enviar_e_conferir(d, partes / v["arquivo"], f"{alvo}/{v['arquivo']}", tmp)
                enviar_e_conferir(d, somas, f"{alvo}/SHA256SUMS", tmp)
                enviar_e_conferir(d, mf, f"{alvo}/manifesto.json", tmp)  # por último: sem ele o conjunto não vale
                d.passo(f"Enviar e reconferir: {nome}", "OK")
            except Falha as x:
                falhas.append(f"{nome}: {x}")
                d.passo(f"Enviar e reconferir: {nome}", "FALHA")
        if a.ambiente == "producao" and not falhas:  # atalho "última cópia" por componente
            for nome, raiz in raizes.items():
                try:
                    for comp, v in arquivos.items():
                        rodar(d, [*RCLONE, "copyto", str(partes / v["arquivo"]), f"{raiz}/01_PRODUCAO/{COMPONENTES[comp]}/ULTIMO_{comp}.tar.gz.age"], "Falha ao atualizar a última cópia.")
                    rodar(d, [*RCLONE, "copyto", str(mf), f"{raiz}/01_PRODUCAO/ULTIMO_manifesto.json"], "Falha ao atualizar a última cópia.")
                except Falha as x:
                    falhas.append(f"{nome}: {x}")
        if len(raizes) == 1:
            d.passo("Segunda cópia independente", "NÃO CONFIGURADA")
        if falhas:
            d.passo("Retenção", "NÃO APLICADA")
        elif alerta_auditoria:
            d.passo("Retenção", "SUSPENSA")  # suspeita de adulteração: guardar tudo
        else:
            aplicar_retencao(d, raizes, a.ambiente, a.tipo, ident, tmp)
            d.passo("Retenção", "OK")
        if alerta_auditoria:
            falhas.append("A auditoria antiga mudou desde o último backup.")
        if nao_zero:
            falhas.append("Há regra financeira ou vínculo quebrado no banco de origem.")
    except Falha as x:
        falhas.append(str(x))
    except Exception as x:  # nunca deixar um erro inesperado imprimir dados
        d.detalhe(repr(x))
        falhas.append(f"Erro inesperado ({type(x).__name__}).")
    situacao = "falha" if falhas else "aprovado"
    for x in falhas:
        d.diz("FALHA: " + x)
    guardar_relatorio(d, raizes, a.ambiente, f"{ident}_{situacao}", "Relatório de backup", situacao, [
        f"Identificador: {ident}", f"Ambiente: {a.ambiente}", f"Tipo: {a.tipo}", f"Data: {momento.isoformat()}", f"Versão do esquema: {man.get('versao_esquema', '-')}",
        *[f"SHA-256 {n}: {v['sha256']}" for n, v in man.get("arquivos", {}).items()], *[f"Problema: {x}" for x in falhas]], tmp)
    publicar_resumo(d, f"Backup {a.tipo}", situacao)
    shutil.rmtree(tmp, ignore_errors=True)
    d_final(situacao)
    return 1 if falhas else 0


def d_final(situacao: str):
    print(f"RESULTADO: {situacao}", flush=True)


def guardar_relatorio(d: Diario, raizes: dict, ambiente: str, nome: str, titulo: str, situacao: str, linhas: list[str], tmp: Path, sub: str = "07_RELATORIOS"):
    md = tmp / "relatorio.md"
    md.write_text(relatorio(titulo, situacao, d, linhas), encoding="utf-8")
    log = tmp / "detalhes.age"
    try:
        cifrar(d.arquivo, log, d)
    except Falha:
        log = None
    for r in raizes.values():
        pasta = f"{r}/{sub}" if ambiente == "producao" else f"{r}/02_TESTES/{sub}"
        for local, fim in ((md, f"{nome}.md"), (log, f"{nome}_detalhes.log.age")):
            if local and subprocess.run([*RCLONE, "copyto", str(local), f"{pasta}/{fim}"], capture_output=True, timeout=300).returncode:
                print("Aviso: um relatório não pôde ser enviado.", flush=True)


def buscar(d: Diario, raizes: dict, qual: str, ambiente: str, ident: str, tmp: Path) -> tuple[dict, str]:
    if qual not in raizes:
        raise Falha("Destino desconhecido.")
    todos = [(m, f"{base_do_ambiente(raizes[qual], ambiente, t)}/{m['id']}") for t in PASTA_TIPO for m in manifestos(d, base_do_ambiente(raizes[qual], ambiente, t), tmp) if aprovado(m)]
    if ident != "ultimo":
        todos = [x for x in todos if x[0]["id"] == ident]
    if not todos:
        raise Falha("Nenhum backup aprovado com esse identificador.")
    return max(todos, key=lambda x: x[0]["criado_em"])


def restaurar(a) -> int:
    tmp = Path(tempfile.mkdtemp(prefix="rs_"))
    os.chmod(tmp, 0o700)
    d = Diario(tmp / "detalhes.log")
    falhas, raizes, man = [], {}, {}
    inicio = agora()
    try:
        alvo = exigir("RESTAURA_DB_URL")
        recusar_destino(alvo, os.environ.get("BACKUP_DB_URL"))
        if a.confirmo != "BANCO-ISOLADO":
            raise Falha("Confirme com --confirmo BANCO-ISOLADO.")
        raizes = destinos()
        man, pasta = buscar(d, raizes, a.de, a.ambiente, a.id, tmp)
        d.passo("Selecionar backup", "OK")
        aberto = tmp / "aberto"
        aberto.mkdir()
        for nome, v in man["arquivos"].items():
            loc = tmp / v["arquivo"]
            rodar(d, [*RCLONE, "copyto", f"{pasta}/{v['arquivo']}", str(loc)], "Falha ao baixar o backup.")
            if sha256(loc) != v["sha256"]:
                raise Falha(f"SHA-256 não confere: {nome}. Use a cópia do outro destino.")
            pac = tmp / f"{nome}.tar.gz"
            decifrar(loc, pac, Path(a.chave), d)
            with tarfile.open(pac) as t:
                t.extractall(aberto, filter="data")
        d.passo("Baixar, conferir SHA-256 e abrir", "OK")
        info = json.loads((aberto / "conferencia.json").read_text(encoding="utf-8"))
        restaurar_banco(alvo, aberto, d)
        d.passo("Restaurar banco e usuários", "OK")
        n = devolver_storage(aberto, d)
        d.passo("Devolver arquivos do Storage", "OK" if n else "OK (não há arquivos)")
        dif = comparar(alvo, info, d)
        for x in dif:
            d.detalhe("diferença: " + x)
        d.passo("Comparar registros, estrutura, saldos e auditoria", "FALHA" if dif else "OK")
        if dif:
            raise Falha("O banco restaurado não é idêntico ao backup.")
    except Falha as x:
        falhas.append(str(x))
    except Exception as x:
        d.detalhe(repr(x))
        falhas.append(f"Erro inesperado ({type(x).__name__}).")
    situacao = "falha" if falhas else "aprovado"
    for x in falhas:
        d.diz("FALHA: " + x)
    if raizes:
        guardar_relatorio(d, raizes, a.ambiente, f"restauracao_{inicio:%Y%m%dT%H%M%SZ}_{situacao}", "Relatório de restauração", situacao,
                          [f"Backup: {man.get('id', '-')}", f"Origem da cópia: {a.de}", f"Duração: {int((agora() - inicio).total_seconds())} s", *[f"Problema: {x}" for x in falhas]], tmp, "06_RESTAURACOES_TESTES")
    publicar_resumo(d, "Restauração", situacao)
    shutil.rmtree(tmp, ignore_errors=True)
    d_final(situacao)
    return 1 if falhas else 0


def vigiar(a) -> int:
    """Não depende de o backup ter rodado: procura, em cada destino, um backup aprovado e recente."""
    tmp = Path(tempfile.mkdtemp(prefix="vg_"))
    d = Diario(tmp / "detalhes.log")
    ruim = 0
    try:
        for nome, r in destinos().items():
            try:
                bons = [m for t in PASTA_TIPO for m in manifestos(d, base_do_ambiente(r, a.ambiente, t), tmp) if aprovado(m)]
                idade = min(((agora() - dt.datetime.fromisoformat(m["criado_em"])).total_seconds() / 3600 for m in bons), default=None)
                bom = idade is not None and idade <= a.horas
                d.passo(f"Backup recente em {nome}", "OK" if bom else "FALHA")
                ruim += not bom
            except Falha:
                d.passo(f"Acesso a {nome}", "FALHA")
                ruim += 1
    except Falha as x:
        d.diz("FALHA: " + str(x))
        ruim += 1
    publicar_resumo(d, "Vigia dos backups", "falha" if ruim else "aprovado")
    shutil.rmtree(tmp, ignore_errors=True)
    return 1 if ruim else 0


def ensaiar_chaves(a) -> int:
    """Prova que cada chave privada, sozinha, abre o que a rotina fecha."""
    tmp = Path(tempfile.mkdtemp(prefix="ch_"))
    d = Diario(tmp / "detalhes.log")
    ruim = 0
    try:
        (tmp / "x").write_text("ensaio", encoding="utf-8")
        cifrar(tmp / "x", tmp / "x.age", d)
        for n, ch in enumerate(a.chave, 1):
            try:
                decifrar(tmp / "x.age", tmp / f"y{n}", Path(ch), d)
                d.passo(f"Chave {n} abre o backup", "OK")
            except Falha:
                d.passo(f"Chave {n} abre o backup", "FALHA")
                ruim += 1
    except Falha as x:
        d.diz("FALHA: " + str(x))
        ruim += 1
    shutil.rmtree(tmp, ignore_errors=True)
    return 1 if ruim else 0


def main() -> int:
    p = argparse.ArgumentParser()
    s = p.add_subparsers(dest="cmd", required=True)
    e = s.add_parser("executar")
    e.add_argument("--tipo", choices=PASTA_TIPO, required=True)
    e.add_argument("--ambiente", choices=["producao", "testes"], required=True)
    r = s.add_parser("restaurar")
    r.add_argument("--id", default="ultimo")
    r.add_argument("--de", default="r2")
    r.add_argument("--ambiente", choices=["producao", "testes"], required=True)
    r.add_argument("--chave", required=True)
    r.add_argument("--confirmo", default="")
    v = s.add_parser("vigiar")
    v.add_argument("--ambiente", choices=["producao", "testes"], required=True)
    v.add_argument("--horas", type=float, default=30)
    c = s.add_parser("ensaiar-chaves")
    c.add_argument("--chave", action="append", required=True)
    a = p.parse_args()
    return {"executar": executar, "restaurar": restaurar, "vigiar": vigiar, "ensaiar-chaves": ensaiar_chaves}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())

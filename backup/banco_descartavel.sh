#!/usr/bin/env bash
# Sobe um Supabase vazio e isolado dentro da própria máquina. Some quando a execução termina.
# Uso: banco_descartavel.sh PASTA PORTA_DO_BANCO bd|completo     (escreve VARIAVEL=valor)
set -euo pipefail
pasta=$1; porta=$2; modo=$3; versao=${SUPABASE_CLI:-2.109.1}
mkdir -p "$pasta"; cd "$pasta"
npx --yes "supabase@$versao" init --yes >/dev/null 2>&1 || npx --yes "supabase@$versao" init >/dev/null
base=$((porta - 1))
# Portas próprias, para conviver com outro Supabase na mesma máquina. Abaixo de 32768: acima disso o Linux usa as portas ao acaso e pode já ter ocupado uma
sed -i -E "s/^port = 54321/port = $base/; s/^port = 54322/port = $porta/; s/^shadow_port = 54320/shadow_port = $((porta - 2))/; s/^project_id = .*/project_id = \"bk$porta\"/" supabase/config.toml
if [ "$modo" = bd ]; then
  npx "supabase@$versao" db start >&2
  echo "BACKUP_VERIFICA_DB_URL=postgresql://postgres:postgres@127.0.0.1:$porta/postgres?sslmode=disable"
else
  npx "supabase@$versao" start -x studio,imgproxy,realtime,edge-runtime,logflare,vector,mailpit,postgres-meta,supavisor >&2
  npx "supabase@$versao" status -o env 2>/dev/null | grep -E '^[A-Z_]+=' | tr -d '"'
fi

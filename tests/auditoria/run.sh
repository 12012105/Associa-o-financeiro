#!/usr/bin/env bash
# Empacota e executa o teste com esbuild (JSX automático), importando o componente real.
set -euo pipefail
cd "$(dirname "$0")/../.."
npx --yes esbuild tests/auditoria/render-lista-auditoria.tsx --bundle --platform=node --format=cjs \
  --jsx=automatic --tsconfig-raw='{"compilerOptions":{"jsx":"react-jsx"}}' \
  --outfile=/tmp/render-lista-auditoria.cjs --log-level=warning
node /tmp/render-lista-auditoria.cjs

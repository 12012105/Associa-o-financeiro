#!/usr/bin/env bash
# Abre um aviso (Issue) no GitHub, que manda e-mail para quem acompanha o repositório. Texto fixo, sem dados do sistema.
# Se já houver um aviso aberto com o mesmo título, só comenta nele.
set -euo pipefail
titulo=$1; link=$2
corpo="A rotina não terminou bem. Os backups anteriores continuam guardados. Detalhes das etapas: $link"
n=$(gh issue list -R "$GITHUB_REPOSITORY" --state open --search "\"$titulo\" in:title" --json number,title --jq "[.[] | select(.title == \"$titulo\")][0].number // empty")
if [ -n "$n" ]; then gh issue comment "$n" -R "$GITHUB_REPOSITORY" --body "$corpo"; else gh issue create -R "$GITHUB_REPOSITORY" --title "$titulo" --body "$corpo"; fi

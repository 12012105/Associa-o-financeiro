#!/usr/bin/env bash
# Roda um teste e publica o resultado como anotação do GitHub. Só para testes com dados fictícios.
set -uo pipefail
titulo=$1; shift
"$@" 2>&1 | tee /tmp/saida.txt; c=${PIPESTATUS[0]}
python3 - "$titulo" "$c" <<'P'
import sys
t, c = sys.argv[1], int(sys.argv[2]); L = open("/tmp/saida.txt", errors="replace").read().splitlines()
esc = lambda s: s.replace("%", "%25").replace("\r", "").replace("\n", "%0A")
txt = [x for x in L if x.startswith(("OK ", "ERRO"))]
corpo = "\n".join(txt + ([] if not c else ["--- fim da saída ---", *L[-40:]]) + L[-1:])
for n in range(0, min(len(corpo), 28000), 3500): print(f"::{'error' if c else 'notice'} title={esc(t)} ({n // 3500 + 1})::{esc(corpo[n:n + 3500])}")
P
exit "$c"

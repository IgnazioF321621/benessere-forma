#!/usr/bin/env bash
# Prepara una sessione nel cloud (o un Mac nuovo) per lavorare su Zona Tracker.
# Installa FUORI dal repo gli strumenti del banco di prove e di wrangler, poi stampa il comando da usare.
# Uso:  source tools/cloud/prepara.sh   (così NODE_PATH resta impostato nella sessione)
# Niente `set -e`: con `source` resterebbe attivo nel terminale e il primo comando fallito lo chiuderebbe.
RADICE="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")/../.." && pwd)"
BANCO="${ZT_BANCO:-$HOME/zt-backup/banco_node}"
mkdir -p "$BANCO"
if [ ! -d "$BANCO/node_modules/jsdom" ] || [ ! -d "$BANCO/node_modules/acorn" ]; then
  (cd "$BANCO" && npm init -y >/dev/null 2>&1 && npm install jsdom acorn >/dev/null 2>&1) \
    || { echo "KO  jsdom e acorn non installati in $BANCO: le prove del banco non partono" >&2; return 1 2>/dev/null || exit 1; }
fi
export NODE_PATH="$BANCO/node_modules"
if [ -z "${CHROME:-}" ]; then
  for c in "${CHROME_PATH:-}" /usr/bin/google-chrome /usr/bin/chromium; do
    if [ -n "$c" ] && [ -x "$c" ]; then export CHROME="$c"; break; fi
  done
fi
if [ ! -d "$RADICE/worker/node_modules/wrangler" ]; then
  (cd "$RADICE/worker" && { npm ci >/dev/null 2>&1 || npm install >/dev/null 2>&1; }) \
    || { echo "KO  wrangler non installato in $RADICE/worker" >&2; return 1 2>/dev/null || exit 1; }
fi
echo "Banco pronto. NODE_PATH=$NODE_PATH  CHROME=${CHROME:-non trovato (le prove col browser si saltano)}"

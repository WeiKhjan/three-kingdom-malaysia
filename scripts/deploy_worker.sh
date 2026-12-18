#!/usr/bin/env bash
# Publishes the game as a single Cloudflare Worker that serves every file from memory.
#   CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... scripts/deploy_worker.sh [worker-name]
# The token needs "Workers Scripts: Edit". The custom domain (tiganegara.aitomate.it.com) is
# attached once in the Cloudflare dashboard or API and stays attached across deploys.
set -euo pipefail
# The game is published by .github/workflows/deploy.yml (Workers Static Assets) on every push to main. This
# script replaces that with the older Worker that serves every file from its own code: only as a fallback.
if [ "${FORCE_OLD_DEPLOY:-}" != "1" ]; then
  echo "Publishing is done by GitHub Actions on push to main (.github/workflows/deploy.yml)." >&2
  echo "To publish the old way anyway (it replaces the Static Assets version): FORCE_OLD_DEPLOY=1 $0" >&2
  exit 1
fi
NAME="${1:-three-kingdom-malaysia}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
git -C "$ROOT" archive HEAD index.html manifest.webmanifest sw.js robots.txt sitemap.xml favicon.ico css js data assets | tar -x -C "$TMP" --one-top-level=site
python3 "$ROOT/scripts/stamp_sw.py" "$TMP/site"
python3 "$ROOT/scripts/pack_worker.py" "$TMP/site" "$TMP/out"
cd "$TMP/out"
# Workers Logs keep only what the Worker logs itself (requests it cannot serve), not every request
echo '{"main_module":"worker.js","compatibility_date":"2026-12-01","observability":{"enabled":true,"head_sampling_rate":1,"logs":{"enabled":true,"invocation_logs":false}}}' > meta.json
args=(-F "metadata=@meta.json;type=application/json" -F "worker.js=@worker.js;filename=worker.js;type=application/javascript+module")
for f in f*.txt; do args+=(-F "$f=@$f;filename=$f;type=text/plain"); done
for f in f*.bin; do if [ -e "$f" ]; then args+=(-F "$f=@$f;filename=$f;type=application/octet-stream"); fi; done
curl -fsS -X PUT "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/workers/scripts/$NAME" \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" "${args[@]}" \
  | python3 -c "import json,sys; d=json.load(sys.stdin); print('deployed' if d['success'] else d['errors'])"

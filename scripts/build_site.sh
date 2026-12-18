#!/usr/bin/env bash
# Builds dist/ from the committed site: hashed file names, the pages in four languages, sw.js, _headers,
# sitemap.xml, robots.txt, llms.txt (scripts/build_site.mjs). Deploy with Workers Static Assets:
#   scripts/build_site.sh && npx wrangler deploy
# or as a single Worker: scripts/deploy_worker.sh (which builds the same dist/ itself).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-$ROOT/dist}"
SRC="$(mktemp -d)"; trap 'rm -rf "$SRC"' EXIT
git -C "$ROOT" archive HEAD index.html manifest.webmanifest sw.js favicon.ico robots.txt css js data assets pages scripts | tar -x -C "$SRC"
node "$SRC/scripts/build_site.mjs" "$OUT"

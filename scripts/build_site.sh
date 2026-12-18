#!/usr/bin/env bash
# Builds dist/ for Workers Static Assets (wrangler.jsonc): the committed site, sw.js stamped with this
# version's file list, and _headers with the caching rules.   scripts/build_site.sh && npx wrangler deploy
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
rm -rf "$ROOT/dist"; mkdir -p "$ROOT/dist"
git -C "$ROOT" archive HEAD index.html manifest.webmanifest sw.js robots.txt sitemap.xml favicon.ico css js data assets | tar -x -C "$ROOT/dist"
python3 "$ROOT/scripts/stamp_sw.py" "$ROOT/dist"
# The page and the service worker are always checked with the server, so a new version is found at once.
# The rest keep 5 minutes and are then revalidated by ETag (a 304 when unchanged): their names carry no
# version, so a longer life could pair a new page with old scripts. Returning players are served by the
# offline cache anyway, and an update re-checks each file (sw.js uses cache: "no-cache").
cat > "$ROOT/dist/_headers" <<'H'
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
/index.html
  Cache-Control: no-cache
/sw.js
  Cache-Control: no-cache
/manifest.webmanifest
  Cache-Control: public, max-age=300, must-revalidate
/css/*
  Cache-Control: public, max-age=300, must-revalidate
/js/*
  Cache-Control: public, max-age=300, must-revalidate
/data/*
  Cache-Control: public, max-age=300, must-revalidate
/assets/*
  Cache-Control: public, max-age=86400, must-revalidate
/favicon.ico
  Cache-Control: public, max-age=86400, must-revalidate
H
echo "dist/ ready"

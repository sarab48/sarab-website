#!/usr/bin/env bash
#
# Publishes the PRIVATE REVIEW COPY of the redesign (v2) — an unlisted address the owner can
# open on his phone away from home, or send to someone for an opinion (asked 2026-12-06).
#
# It is NOT the live site and cannot reach it:
#   - its own Cloudflare Pages project (name kept in ops/v2-preview.txt, which is not in git),
#     NOT `sarab-website`; no custom domain, so no DNS record is added or touched;
#   - static files only: wrangler runs from an empty temp folder, so the repo's wrangler.toml
#     (database binding, secrets) and functions/ (booking + office APIs) are never uploaded;
#   - built with VITE_PREVIEW=1 (vite.config.js + src/config.js): nothing from public/
#     (no office dashboard files, no old people photos), the form sends nothing, no visits
#     are counted, the Meta Pixel does not run, and crawlers are told to stay out.
#
# The address is unlisted, not password-protected: whoever has the link can open it.
#
#   bash tools/preview.sh           build + publish (creates the project the first time)
#   bash tools/preview.sh --delete  take the review copy down for good
#
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
NAME_FILE=ops/v2-preview.txt
WRANGLER="$ROOT/node_modules/.bin/wrangler"

export CLOUDFLARE_API_TOKEN; CLOUDFLARE_API_TOKEN=$(cat ~/.secrets/sarab-cf-token)
export CLOUDFLARE_ACCOUNT_ID; CLOUDFLARE_ACCOUNT_ID=$(sed -n 's/^CF_ACCOUNT_ID = "\(.*\)"/\1/p' wrangler.toml)

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
mkdir "$WORK/run"            # wrangler's working folder: no wrangler.toml, no functions/

if [ "${1:-}" = "--delete" ]; then
  [ -f "$NAME_FILE" ] || { echo "no review copy on record ($NAME_FILE is missing)"; exit 1; }
  NAME=$(cat "$NAME_FILE")
  (cd "$WORK/run" && "$WRANGLER" pages project delete "$NAME" --yes)
  rm -f "$NAME_FILE"
  echo "review copy $NAME deleted"
  exit 0
fi

# 1) build — into a temp folder, never into dist/
OUT="$WORK/site"
VITE_PREVIEW=1 npx vite build --outDir "$OUT" --emptyOutDir >/dev/null

# 2) refuse to publish anything that is not the review build
[ -f "$OUT/index.html" ]                          || { echo "STOP: no index.html"; exit 1; }
grep -q 'noindex' "$OUT/_headers"                 || { echo "STOP: not a review build (no noindex header)"; exit 1; }
[ ! -e "$OUT/office" ] && [ ! -e "$OUT/functions" ] || { echo "STOP: office files in the build"; exit 1; }
grep -q 'formDemo:!0' "$OUT"/assets/index-*.js    || { echo "STOP: the form is not in demo mode"; exit 1; }
EXTRA=$(find "$OUT" -type f | grep -v -E '/assets/[^/]+-[A-Za-z0-9_-]{8}\.[a-z0-9]+$' | sed "s|$OUT/||" | LC_ALL=C sort | tr '\n' ' ')
[ "$EXTRA" = "_headers apple-touch-icon.png favicon-16.png favicon-32.png index.html og-brand.jpg privacy.html robots.txt " ] \
                                                  || { echo "STOP: unexpected files: $EXTRA"; exit 1; }

# 3) the project — created once, with a name nobody can guess
if [ ! -f "$NAME_FILE" ]; then
  NAME="sarab-v2-$(od -An -N5 -tx1 /dev/urandom | tr -d ' \n')"
  (cd "$WORK/run" && "$WRANGLER" pages project create "$NAME" --production-branch main)
  mkdir -p ops && echo "$NAME" > "$NAME_FILE"
fi
NAME=$(cat "$NAME_FILE")
[ "$NAME" != "sarab-website" ] || { echo "STOP: that is the live project"; exit 1; }

# 4) publish
(cd "$WORK/run" && "$WRANGLER" pages deploy "$OUT" --project-name "$NAME" --branch main --commit-dirty=true)
echo
echo "Review copy:  https://$NAME.pages.dev"

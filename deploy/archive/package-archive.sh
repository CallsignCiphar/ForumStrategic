#!/usr/bin/env bash
# Package the recovered article archive for upload to the live API.
# Run on the machine that holds articles/ (the owner's Mac):
#   deploy/archive/package-archive.sh             -> dist/psf-archive-YYYYMMDD.tar.gz (with PDFs)
#   deploy/archive/package-archive.sh --no-pdfs   -> smaller bundle without the per-article PDFs
# Contents: posts/<folder>/{article.json,assets/,article.pdf} from articles/scraped_articles/posts
#           plus catalog/ (listing metadata and images). Raw captures (source.html etc.) are left out.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SRC="$ROOT/articles/scraped_articles/posts"
WITH_PDFS=1; [[ "${1:-}" == "--no-pdfs" ]] && WITH_PDFS=0
STAGE="$(mktemp -d)"; trap 'rm -rf "$STAGE"' EXIT
mkdir -p "$STAGE/posts" "$ROOT/dist"

n=0
for dir in "$SRC"/*/; do
  folder="$(basename "$dir")"
  [[ -f "$dir/article.json" ]] || continue
  mkdir -p "$STAGE/posts/$folder"
  cp "$dir/article.json" "$STAGE/posts/$folder/"
  [[ -d "$dir/assets" ]] && cp -R "$dir/assets" "$STAGE/posts/$folder/"
  [[ $WITH_PDFS == 1 && -f "$dir/article.pdf" ]] && cp "$dir/article.pdf" "$STAGE/posts/$folder/"
  n=$((n + 1))
done
# Articles already promoted into articles/posts take precedence over the raw copies.
cp -R "$ROOT/articles/posts/." "$STAGE/posts/" 2>/dev/null || true
cp -R "$ROOT/articles/catalog" "$STAGE/catalog"
find "$STAGE" -name .DS_Store -delete

echo "Validating with the API's own loader…"
(cd "$ROOT/backend" && ARTICLES_DIR="$STAGE" ./node_modules/.bin/tsx src/db/import-archive.ts --dry-run)

OUT="$ROOT/dist/psf-archive-$(date +%Y%m%d).tar.gz"
# No Apple xattrs/resource forks: GNU tar on the server would warn about every file.
COPYFILE_DISABLE=1 tar --no-xattrs --no-mac-metadata -czf "$OUT" -C "$STAGE" posts catalog
(cd "$(dirname "$OUT")" && shasum -a 256 "$(basename "$OUT")") | tee "$OUT.sha256"
echo "✓ $n article folders → $OUT ($(du -h "$OUT" | cut -f1))"

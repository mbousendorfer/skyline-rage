#!/usr/bin/env bash
# Production build for GitHub Pages (served under /skyline-rage/). Used by scripts/deploy.sh and the
# deploy workflow (.github/workflows/deploy.yml). Portable: perl instead of BSD/GNU-specific sed -i.
set -euo pipefail

BASE_HREF="/skyline-rage/"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [ ! -d "node_modules/@agorapulse/ui-theme" ]; then
  echo "error: design-system packages missing — run 'npm ci' first" >&2
  exit 1
fi

echo "==> Building (base-href=${BASE_HREF})"
node_modules/.bin/ng build --base-href="$BASE_HREF" --configuration=production

BUILD_DIR="$ROOT_DIR/dist/compose-claude/browser"
[ -f "$BUILD_DIR/index.html" ] || { echo "error: build output not found at $BUILD_DIR" >&2; exit 1; }

# --base-href doesn't rewrite absolute URLs hardcoded in SCSS (url(/assets/lib-ui-theme/fonts/...) in theme.scss).
# index.html carries Angular's inlined critical CSS, so it gets the same rewrite.
echo "==> Rewriting absolute /assets/ URLs in built CSS"
find "$BUILD_DIR" -maxdepth 1 -type f \( -name '*.css' -o -name 'index.html' \) -exec perl -pi -e "s|url\(/assets/|url(${BASE_HREF}assets/|g" {} +

# The DS avatar resolves network badges as `../../assets/lib-ui-symbol/...`, which escapes the base href.
echo "==> Rewriting ../../assets/ URLs in built JS"
find "$BUILD_DIR" -type f -name '*.js' -exec perl -pi -e 's|`\.\./\.\./assets/|`assets/|g' {} +

touch "$BUILD_DIR/.nojekyll"

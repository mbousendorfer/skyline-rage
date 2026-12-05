#!/usr/bin/env bash
# Build and publish compose-claude to GitHub Pages (mbousendorfer/skyline-rage).
#
# Usage: ./scripts/deploy.sh
#
# Requires: npm dependencies installed, git push access to the repo.

set -euo pipefail

REPO_OWNER="mbousendorfer"
REPO_NAME="skyline-rage"
BASE_HREF="/${REPO_NAME}/"

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

# The design system comes from the public npm packages (SCSS include paths and
# assets are wired in angular.json), so no ../design checkout is needed.
if [ ! -d "node_modules/@agorapulse/ui-theme" ]; then
  echo "error: design-system packages missing — run 'npm install' first" >&2
  exit 1
fi

echo "==> Building (base-href=${BASE_HREF})"
node_modules/.bin/ng build --base-href="$BASE_HREF" --configuration=production

BUILD_DIR="$ROOT_DIR/dist/compose-claude/browser"
if [ ! -f "$BUILD_DIR/index.html" ]; then
  echo "error: build output not found at $BUILD_DIR" >&2
  exit 1
fi

# Angular's --base-href doesn't rewrite absolute URLs hardcoded in SCSS
# (e.g. url(/assets/lib-ui-theme/fonts/...) in theme.scss). On GitHub Pages
# the site is served under /${REPO_NAME}/, so we rewrite those URLs in the
# built CSS to include the prefix.
echo "==> Rewriting absolute /assets/ URLs in built CSS"
find "$BUILD_DIR" -type f -name '*.css' -exec \
  sed -i '' "s|url(/assets/|url(${BASE_HREF}assets/|g" {} +

# The DS avatar resolves network badges as `../../assets/lib-ui-symbol/...`,
# which escapes the base href and 404s under /${REPO_NAME}/. Make it relative
# to the base href instead.
echo "==> Rewriting ../../assets/ URLs in built JS"
find "$BUILD_DIR" -type f -name '*.js' -exec \
  sed -i '' 's|`\.\./\.\./assets/|`assets/|g' {} +

MAIN_SHA="$(git rev-parse --short HEAD)"
TMP="$(mktemp -d -t skyline-rage-ghpages)"
trap 'rm -rf "$TMP"' EXIT

echo "==> Staging build in $TMP"
cp -R "$BUILD_DIR"/. "$TMP/"
touch "$TMP/.nojekyll"

cd "$TMP"
git init -b gh-pages -q
git add .
git commit -q -m "deploy: build from main@${MAIN_SHA}"
git remote add origin "https://github.com/${REPO_OWNER}/${REPO_NAME}.git"
echo "==> Force-pushing to origin/gh-pages"
git push -f origin gh-pages

echo
echo "Deployed. Site: https://${REPO_OWNER}.github.io/${REPO_NAME}/"
echo "(GitHub Pages may take 30-60s to refresh the CDN.)"

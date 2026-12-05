#!/usr/bin/env bash
# Build and publish compose-claude to GitHub Pages (mbousendorfer/skyline-rage).
#
# Usage: ./scripts/deploy.sh — manual fallback; every push to main deploys through .github/workflows/deploy.yml.
#
# Requires: npm dependencies installed, git push access to the repo.

set -euo pipefail

REPO_OWNER="mbousendorfer"
REPO_NAME="skyline-rage"

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

"$ROOT_DIR/scripts/build-pages.sh"
BUILD_DIR="$ROOT_DIR/dist/compose-claude/browser"

MAIN_SHA="$(git rev-parse --short HEAD)"
TMP="$(mktemp -d -t skyline-rage-ghpages)"
trap 'rm -rf "$TMP"' EXIT

echo "==> Staging build in $TMP"
cp -R "$BUILD_DIR"/. "$TMP/"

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

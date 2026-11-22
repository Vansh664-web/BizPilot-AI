#!/usr/bin/env bash
# Standard release workflow for BizPilot AI.
# 1. typecheck + build
# 2. commit any local changes
# 3. push to GitHub (origin/master)
# 4. deploy to Vercel production when VERCEL_TOKEN is available
#
# Secrets are never printed. VERCEL_TOKEN is read from the environment only.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "==> typecheck"
npm run typecheck

echo "==> build"
npm run build

echo "==> git status"
if [[ -n "$(git status --porcelain)" ]]; then
  message="${1:-chore: update BizPilot AI}"
  git add -A
  git commit -m "$message"
  echo "committed: $message"
else
  echo "nothing to commit"
fi

echo "==> push to GitHub"
git push origin master

echo "==> deploy to Vercel production"
if [[ -n "${VERCEL_TOKEN:-}" ]]; then
  npx --yes vercel deploy --prod --yes --token "$VERCEL_TOKEN"
elif command -v vercel >/dev/null 2>&1 && vercel whoami >/dev/null 2>&1; then
  # Uses the persistent Vercel CLI session in ~/.local/share/com.vercel.cli/auth.json
  vercel deploy --prod --yes
else
  echo "Vercel deploy SKIPPED: no VERCEL_TOKEN and no saved CLI login."
  echo "Run 'vercel login' once, or set VERCEL_TOKEN, then re-run this script."
fi

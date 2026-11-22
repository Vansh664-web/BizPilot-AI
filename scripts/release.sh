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

if [[ -z "${VERCEL_TOKEN:-}" ]]; then
  echo "==> Vercel deploy SKIPPED"
  echo "VERCEL_TOKEN is not set. Set it in your shell or CI environment to auto-deploy."
  echo "The GitHub push above still triggers Vercel's Git integration if it is connected to this repository."
  exit 0
fi

echo "==> deploy to Vercel production"
npx --yes vercel deploy --prod --yes --token "$VERCEL_TOKEN"

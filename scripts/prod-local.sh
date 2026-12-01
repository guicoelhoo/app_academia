#!/usr/bin/env bash
# Build de produção apontando para o Supabase LOCAL e `next start` (para testar o service worker
# e o modo offline, que não rodam no dev). Uso: bash scripts/prod-local.sh [porta]
set -euo pipefail
export PATH="/c/Program Files/Docker/Docker/resources/bin:$PATH"
eval "$(npx supabase status -o env 2>/dev/null | grep -E '^(API_URL|PUBLISHABLE_KEY|SECRET_KEY)=')"
export NEXT_PUBLIC_SUPABASE_URL="$API_URL"
export NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$PUBLISHABLE_KEY"
export SUPABASE_SECRET_KEY="$SECRET_KEY"
npx next build
exec npx next start -p "${1:-3100}"

#!/usr/bin/env bash
# Sobe o site em modo dev apontando para o Supabase LOCAL (Docker), sem mexer no .env.local.
# Uso: bash scripts/dev-local.sh [porta]
set -euo pipefail
export PATH="/c/Program Files/Docker/Docker/resources/bin:$PATH"
eval "$(npx supabase status -o env 2>/dev/null | grep -E '^(API_URL|PUBLISHABLE_KEY|SECRET_KEY)=')"
NEXT_PUBLIC_SUPABASE_URL="$API_URL" \
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$PUBLISHABLE_KEY" \
SUPABASE_SECRET_KEY="$SECRET_KEY" \
  exec npx next dev -p "${1:-3000}"

# Usado por backup.sh, restaurar.sh e erros.sh. Precisa de DB_URL (Session pooler do Supabase, como
# copiado do painel) e DB_PASSWORD. O cliente do Postgres roda em Docker, na versão do servidor.
set -euo pipefail
: "${DB_URL:?falta DB_URL}" "${DB_PASSWORD:?falta DB_PASSWORD}"
IMG="${PG_IMAGE:-postgres:17-alpine}"
# A senha vai por fora da URL: assim funciona com qualquer caractere e o "[YOUR-PASSWORD]" pode ficar.
URL="$(printf '%s' "$DB_URL" | sed -E 's#^(postgres(ql)?://[^:@/]+)(:.*)?@([^@]+)$#\1@\4#')"
export PGPASSWORD="$DB_PASSWORD" PGSSLMODE="${PGSSLMODE:-require}"
pg() { docker run --rm -i --network host -e PGPASSWORD -e PGSSLMODE "$IMG" "$@"; }
sql() { pg psql "$URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
# "tabela linhas" de tudo o que a cópia leva.
COUNTS="select table_schema||'.'||table_name||' '||(xpath('/row/n/text()',
  query_to_xml(format('select count(*) n from %I.%I', table_schema, table_name), false, true, '')))[1]
  from information_schema.tables
  where table_type='BASE TABLE'
    and (table_schema='public' or (table_schema='auth' and table_name in ('users','identities')))
  order by 1"

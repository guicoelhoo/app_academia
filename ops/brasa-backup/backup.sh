#!/usr/bin/env bash
# Cópia de segurança: contas, dados do app e arquivos (fotos). Uso: bash backup.sh [pasta]
# Falha (e o GitHub avisa por e-mail) se a cópia sair vazia ou não abrir num banco limpo.
cd "$(dirname "$0")" && source ./comum.sh
OUT="${1:-copia}"
mkdir -p "$OUT/banco" "$OUT/fotos"

sql -At -c "$COUNTS" > "$OUT/banco/contagem.txt"
pg pg_dump "$URL" --schema-only --no-owner -n public -n auth > "$OUT/banco/estrutura.sql"
pg pg_dump "$URL" --data-only --no-owner -t 'public.*' -t auth.users -t auth.identities \
  > "$OUT/banco/dados.sql"
for t in auth.users public.profiles public.programs; do
  n="$(awk -v t="$t" '$1==t{print $2}' "$OUT/banco/contagem.txt")"
  [ "${n:-0}" -gt 0 ] || { echo "Cópia vazia: $t"; exit 1; }
done

# Abre a cópia num Postgres limpo e compara as contagens: cópia que não abre não serve.
docker rm -f brasa-teste >/dev/null 2>&1 || true
docker run -d --name brasa-teste -e POSTGRES_PASSWORD=teste "$IMG" >/dev/null
trap 'docker rm -f brasa-teste >/dev/null 2>&1 || true' EXIT
t() { docker exec -i brasa-teste psql -U postgres -X -q -v ON_ERROR_STOP=1 "$@"; }
for _ in $(seq 1 60); do
  # Pelo TCP: durante a criação o banco só atende pelo socket e ainda reinicia uma vez.
  docker exec brasa-teste pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1 && break
  sleep 1
done
# Papéis citados nas regras de acesso, e o schema public, que a estrutura cria de novo.
sql -At -c "select format('create role %I;', rolname) from pg_roles
  where rolname !~ '^pg_' and rolname <> 'postgres'" | t >/dev/null
t -c "drop schema public cascade" >/dev/null 2>&1
t < "$OUT/banco/estrutura.sql" >/dev/null
{ echo "set session_replication_role = replica;"; cat "$OUT/banco/dados.sql"; } | t -1 >/dev/null
t -At -c "$COUNTS" > "$OUT/banco/contagem-teste.txt"
if ! diff "$OUT/banco/contagem.txt" "$OUT/banco/contagem-teste.txt"; then
  # Alguém pode ter gravado algo entre a contagem e a cópia: conta de novo antes de reclamar.
  sql -At -c "$COUNTS" | diff - "$OUT/banco/contagem-teste.txt" || { echo "A cópia não confere"; exit 1; }
fi
rm "$OUT/banco/contagem-teste.txt"

node arquivos.mjs baixar "$OUT/fotos"
echo "Cópia pronta e conferida:"
cat "$OUT/banco/contagem.txt"

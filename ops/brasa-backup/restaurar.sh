#!/usr/bin/env bash
# Põe uma cópia num projeto Supabase NOVO, já com as tabelas (npx supabase db push) e sem usuários.
# Uso: bash restaurar.sh <pasta com banco/ e fotos/>
cd "$(dirname "$0")" && source ./comum.sh
IN="${1:?pasta da cópia}"
[ -s "$IN/banco/dados.sql" ] || { echo "Não achei $IN/banco/dados.sql"; exit 1; }
if [ "$(sql -At -c 'select count(*) from auth.users')" != 0 ]; then
  echo "Este projeto já tem usuários. Restaurar por cima misturaria os dados: use um projeto novo."
  exit 1
fi
# Tudo ou nada (-1). Sem gatilhos: o cadastro não deve criar perfis que já vêm na cópia.
{ echo "set session_replication_role = replica;"; cat "$IN/banco/dados.sql"; } | sql -1 >/dev/null
sql -At -c "$COUNTS" | diff "$IN/banco/contagem.txt" - && echo "Banco restaurado e conferido."
[ ! -d "$IN/fotos" ] || node arquivos.mjs enviar "$IN/fotos"

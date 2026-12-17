#!/usr/bin/env bash
# Procura erros novos do app e abre uma issue aqui (o GitHub manda e-mail). Roda todo dia.
# Sem erro novo, não faz nada. Um erro já avisado só volta se continuar depois de 7 dias.
cd "$(dirname "$0")" && source ./comum.sh
NEW="(notified_at is null or last_seen > notified_at + interval '7 days')"
N="$(sql -At -c "select count(*) from public.app_errors where $NEW")"
echo "Erros novos: $N"
[ "$N" -gt 0 ] || exit 0
SEEN="$(sql -At -c 'select now()')"
BODY="$(mktemp)"
{
  echo "Erros que apareceram no app. Peça ao Claude para olhar esta issue."
  echo
  # Dentro de bloco de código e sem crase: o texto vem de fora e não pode virar link nem menção.
  echo '~~~text'
  sql -At -c "select replace(format(E'%s vez(es) · %s · %s\n%s\n%s\nversão %s · %s\nde %s a %s\n',
      times, source, coalesce(path,'?'), message, coalesce(stack,''), coalesce(version,'?'),
      coalesce(agent,'?'), first_seen::timestamp(0), last_seen::timestamp(0)), '~~~', '---')
    from public.app_errors where $NEW order by times desc limit 20"
  echo '~~~'
} > "$BODY"
${GH:-gh} issue create --title "Erros no app: $N" --body-file "$BODY" ${OWNER:+--assignee "$OWNER"}
sql -c "update public.app_errors set notified_at = now() where $NEW and last_seen <= '$SEEN'"

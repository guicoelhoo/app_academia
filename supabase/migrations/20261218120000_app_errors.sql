-- Erros do app (fase 23): para saber quando uma tela quebra, sem depender de alguém mandar print.
-- Não guarda quem foi: só a mensagem, a tela e o navegador. Uma linha por erro, com contador.
create table public.app_errors (
  fingerprint text primary key,
  source text not null,
  message text not null,
  stack text,
  path text,
  agent text,
  version text,
  times integer not null default 1,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  -- quando o aviso foi mandado (ops/brasa-backup/erros.sh)
  notified_at timestamptz
);
alter table public.app_errors enable row level security;
revoke all on public.app_errors from public, anon, authenticated;

-- Única porta de entrada, aberta até para quem não entrou (a tela de login também pode quebrar).
-- Por isso tudo tem limite: tamanho dos textos, 50 erros diferentes por dia e 90 dias de vida.
create or replace function public.report_error(
  p_source text, p_message text, p_stack text default null,
  p_path text default null, p_agent text default null, p_version text default null
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_source text := left(coalesce(p_source, '?'), 20);
  v_message text := left(coalesce(nullif(btrim(p_message), ''), '(sem mensagem)'), 300);
  v_id text := md5(v_source || '|' || v_message || '|' || left(coalesce(p_path, ''), 120));
begin
  update public.app_errors
    set times = least(times, 1000000) + 1, last_seen = now(),
        version = left(p_version, 20), agent = left(p_agent, 200)
    where fingerprint = v_id;
  if found then return; end if;
  delete from public.app_errors where last_seen < now() - interval '90 days';
  if (select count(*) from public.app_errors where first_seen > now() - interval '1 day') >= 50 then
    return;
  end if;
  insert into public.app_errors (fingerprint, source, message, stack, path, agent, version)
  values (v_id, v_source, v_message, left(p_stack, 2000), left(p_path, 120), left(p_agent, 200),
          left(p_version, 20))
  on conflict (fingerprint) do nothing;
end $$;
revoke all on function public.report_error(text, text, text, text, text, text) from public;
grant execute on function public.report_error(text, text, text, text, text, text)
  to anon, authenticated;

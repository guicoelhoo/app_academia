-- Correções da auditoria de segurança (18/12/2026).

-- 1) Foto de perfil: o caminho tem de ficar na pasta da própria pessoa. Antes dava para gravar o
--    caminho da foto de outra pessoa e abri-la pela regra "avatar: ler o dos amigos".
update public.profiles set avatar_path = null
  where avatar_path is not null and split_part(avatar_path, '/', 1) <> id::text;
alter table public.profiles add constraint profiles_avatar_own_folder
  check (avatar_path is null or (split_part(avatar_path, '/', 1) = id::text
    and avatar_path !~ '\.\.' and length(avatar_path) <= 120));

-- 2) Tentativas de senha (src/lib/loginGuard.ts). Só o servidor usa; conta e endereço em hash.
create table public.login_failures (
  account text not null,
  ip text not null,
  at timestamptz not null default now()
);
create index login_failures_account on public.login_failures (account, at);
create index login_failures_ip on public.login_failures (ip, at);
alter table public.login_failures enable row level security;
revoke all on public.login_failures from public, anon, authenticated;

create or replace function public.login_allowed(p_account text, p_ip text)
returns boolean language sql stable security definer set search_path = '' as $$
  select
    (select count(*) from public.login_failures
      where account = p_account and ip = p_ip and at > now() - interval '15 minutes') < 5
    and (select count(*) from public.login_failures
      where account = p_account and at > now() - interval '15 minutes') < 30
    and (select count(*) from public.login_failures
      where ip = p_ip and at > now() - interval '15 minutes') < 20;
$$;

create or replace function public.login_result(p_account text, p_ip text, p_ok boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_ok then
    delete from public.login_failures where account = p_account and ip = p_ip;
  else
    insert into public.login_failures (account, ip) values (left(p_account, 64), left(p_ip, 64));
  end if;
  delete from public.login_failures where at < now() - interval '1 day';
end $$;

revoke all on function public.login_allowed(text, text) from public, anon, authenticated;
revoke all on function public.login_result(text, text, boolean) from public, anon, authenticated;
grant execute on function public.login_allowed(text, text) to service_role;
grant execute on function public.login_result(text, text, boolean) to service_role;
grant all on public.login_failures to service_role;

-- 3) Limites nos campos que a própria pessoa grava. "not valid": vale para o que for gravado daqui
--    em diante, sem travar o db push por causa de alguma linha antiga.
alter table public.prs
  add constraint prs_reps_range check (reps between 0 and 999) not valid,
  add constraint prs_note_size check (length(note) <= 500) not valid;
alter table public.workout_sessions
  add constraint ws_checked_size check (pg_column_size(checked) <= 65536) not valid,
  add constraint ws_weights_size check (pg_column_size(weights) <= 65536) not valid;
alter table public.program_state
  add constraint ps_makeup_size check (pg_column_size(makeup) <= 4096) not valid,
  add constraint ps_prep_size check (pg_column_size(prep) <= 16384) not valid;
alter table public.checkins
  add constraint checkins_summary_size check (pg_column_size(summary) <= 32768) not valid;
alter table public.body_scans
  add constraint bs_segments_size check (pg_column_size(segments) <= 8192) not valid,
  add constraint bs_extra_size check (pg_column_size(extra) <= 16384) not valid;
alter table public.profiles
  add constraint profiles_onboarding_size check (pg_column_size(onboarding) <= 16384) not valid;

-- 4) Treino concluído não pode ter data no futuro (o ranking conta esses dias). Um dia de folga
--    por causa do fuso. Gatilho e não check: a regra depende do dia de hoje.
create or replace function public.guard_done_on()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.done_on > current_date + 1
     and (tg_op = 'INSERT' or new.done_on is distinct from old.done_on) then
    raise exception 'data do treino no futuro' using errcode = '22008';
  end if;
  return new;
end $$;
create trigger workout_sessions_done_on before insert or update on public.workout_sessions
  for each row execute function public.guard_done_on();
revoke execute on function public.guard_done_on() from public, anon, authenticated;

-- 5) Aviso de erros: o mesmo erro grava no máximo uma vez por minuto (o contador era um jeito
--    de forçar escrita sem parar, sem login).
create or replace function public.report_error(
  p_source text, p_message text, p_stack text default null,
  p_path text default null, p_agent text default null, p_version text default null
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_source text := left(coalesce(p_source, '?'), 20);
  v_message text := left(coalesce(nullif(btrim(p_message), ''), '(sem mensagem)'), 300);
  v_id text := md5(v_source || '|' || v_message || '|' || left(coalesce(p_path, ''), 120));
  v_last timestamptz;
begin
  select last_seen into v_last from public.app_errors where fingerprint = v_id;
  if found then
    if v_last > now() - interval '1 minute' then return; end if;
    update public.app_errors
      set times = least(times, 1000000) + 1, last_seen = now(),
          version = left(p_version, 20), agent = left(p_agent, 200)
      where fingerprint = v_id;
    return;
  end if;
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

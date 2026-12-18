-- Lembrete de treino (aviso no celular). Um aparelho por linha: o endereço de envio que o navegador
-- gera, as chaves dele, o horário e os dias que a pessoa escolheu. Quem envia é o servidor
-- (/api/lembretes, chamado a cada 10 minutos pelo GitHub); o app só cadastra e descadastra.
create table public.push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  -- Só os serviços de aviso dos navegadores. Sem isso, o servidor enviaria para qualquer endereço
  -- que a pessoa digitasse (SSRF).
  endpoint text not null unique check (
    length(endpoint) <= 600
    and (endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/[^[:space:]]+$'
    -- O Chrome também entrega endereços do FCM em hosts regionais do google.com
    or endpoint ~ '^https://[a-z0-9-]+\.google\.com/fcm/send/[^[:space:]]+$')
  ),
  p256dh text not null check (length(p256dh) between 20 and 200),
  auth text not null check (length(auth) between 10 and 100),
  tz text not null default 'America/Sao_Paulo' check (tz ~ '^[A-Za-z0-9_+/-]{1,64}$'),
  remind_at time not null default '18:00',
  -- 0 = domingo ... 6 = sábado (como o getDay do JavaScript)
  days smallint[] not null default '{1,2,3,4,5}'
    check (cardinality(days) <= 7 and days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  enabled boolean not null default true,
  last_sent date,
  created_at timestamptz not null default now()
);
create index push_devices_user on public.push_devices (user_id);

alter table public.push_devices enable row level security;
create policy "aparelhos: ler os meus" on public.push_devices
  for select using (user_id = (select auth.uid()));
create policy "aparelhos: apagar os meus" on public.push_devices
  for delete using (user_id = (select auth.uid()));

revoke all on public.push_devices from public, anon, authenticated;
grant select, delete on public.push_devices to authenticated;
grant all on public.push_devices to service_role;

-- Cadastra ou atualiza este aparelho. O mesmo aparelho que troca de conta passa para a conta nova
-- (o endereço é único). No máximo 5 aparelhos por pessoa.
create or replace function public.save_push_device(
  p_endpoint text, p_p256dh text, p_auth text, p_tz text,
  p_remind_at time, p_days smallint[], p_enabled boolean
) returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'sem login' using errcode = '28000'; end if;
  if not exists (select 1 from public.push_devices where endpoint = p_endpoint and user_id = me)
     and (select count(*) from public.push_devices where user_id = me) >= 5 then
    raise exception 'aparelhos demais' using errcode = '54000';
  end if;
  insert into public.push_devices (user_id, endpoint, p256dh, auth, tz, remind_at, days, enabled)
  values (me, p_endpoint, p_p256dh, p_auth, p_tz, p_remind_at, p_days, p_enabled)
  on conflict (endpoint) do update set
    user_id = me, p256dh = excluded.p256dh, auth = excluded.auth, tz = excluded.tz,
    remind_at = excluded.remind_at, days = excluded.days, enabled = excluded.enabled,
    -- mudou o horário: vale de novo hoje
    last_sent = case when public.push_devices.remind_at is distinct from excluded.remind_at
                      or public.push_devices.user_id <> me then null
                     else public.push_devices.last_sent end;
end $$;
revoke all on function public.save_push_device(text, text, text, text, time, smallint[], boolean)
  from public, anon;
grant execute on function public.save_push_device(text, text, text, text, time, smallint[], boolean)
  to authenticated;

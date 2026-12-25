-- Meta do mês em conjunto e a semana de cada um, entre amigos.
-- Participar é ter uma meta: month_goal vazio = fora, e é assim que todo mundo começa. É separado do
-- ranking (share_ranking), porque aqui os amigos veem também EM QUE DIAS da semana a pessoa treinou.
-- Vale nos dois sentidos: só vê a dos outros quem mostra a sua.

alter table public.profiles add column if not exists month_goal smallint
  check (month_goal between 1 and 31);

-- A própria pessoa e os amigos aceitos que também participam. Vazio para quem não participa.
-- days: dias com treino concluído no mês até hoje; week: os dias treinados desta semana (a partir de
-- segunda), que pode começar no mês anterior. "Hoje" vem do aparelho (fuso da pessoa), com um dia de
-- folga: assim ninguém percorre a história de um amigo mudando a data.
create or replace function public.friend_month(p_today date)
returns table (
  user_id uuid, name text, username text, goal integer, days integer, week date[], is_me boolean
)
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  month_start date := date_trunc('month', p_today)::date;
  week_start date := date_trunc('week', p_today)::date;
begin
  if me is null then
    raise exception 'sem sessão';
  end if;
  if p_today is null or abs(p_today - current_date) > 1 then
    raise exception 'data inválida';
  end if;
  if not exists (select 1 from public.profiles p where p.id = me and p.month_goal is not null) then
    return;
  end if;
  return query
    with members as (
      select me as id
      union
      select case when f.requester = me then f.addressee else f.requester end
      from public.friendships f
      where f.status = 'accepted' and me in (f.requester, f.addressee)
    )
    select p.id, p.name, p.username, p.month_goal::integer,
      (select count(distinct ws.done_on)::integer
       from public.workout_sessions ws
       where ws.user_id = p.id and ws.deleted_at is null
         and ws.done_on between month_start and p_today),
      array(
        select distinct ws.done_on
        from public.workout_sessions ws
        where ws.user_id = p.id and ws.deleted_at is null
          and ws.done_on between week_start and p_today
        order by 1
      ),
      p.id = me
    from members m
    join public.profiles p on p.id = m.id
    where p.month_goal is not null
    order by (p.id = me) desc, p.name, p.id;
end $$;

revoke execute on function public.friend_month(date) from public, anon;
grant execute on function public.friend_month(date) to authenticated;

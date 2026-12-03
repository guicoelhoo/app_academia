-- Ranking entre amigos (fase 13): dias treinados na semana, no mês e no total.
-- Amizade por pedido pelo @usuário: quem recebe aceita ou recusa. Ninguém vê nada de quem não é
-- amigo aceito. Participar do ranking é opcional (profiles.share_ranking, desligado por padrão) e
-- vale nos dois sentidos: só vê o ranking quem também aparece nele.
-- Os treinos dos outros continuam protegidos pela RLS; o ranking só expõe a contagem de dias, por
-- funções security definer que conferem tudo pelo auth.uid().

alter table public.profiles add column share_ranking boolean not null default false;

create table public.friendships (
  requester uuid not null references auth.users on delete cascade,
  addressee uuid not null references auth.users on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (requester, addressee),
  check (requester <> addressee)
);
-- Um par só, em qualquer direção (A→B e B→A não convivem).
create unique index friendships_pair
  on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index friendships_addressee on public.friendships (addressee);

alter table public.friendships enable row level security;
create policy "amizade: ver as minhas" on public.friendships for select to authenticated
  using ((select auth.uid()) in (requester, addressee));
-- Escrita só pelas funções abaixo.
grant select on public.friendships to authenticated;
grant all on public.friendships to service_role;

create index workout_sessions_user_done on public.workout_sessions (user_id, done_on)
  where done_on is not null and deleted_at is null;

-- ---------------------------------------------------------------- pedidos
-- Resultado: sent | accepted (o outro já tinha pedido) | pending | already | self | not_found | limit
create or replace function public.send_friend_request(p_username text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  other uuid;
  cur public.friendships;
begin
  if me is null then
    raise exception 'sem sessão';
  end if;
  select id into other from public.profiles
  where username = lower(trim(both from ltrim(trim(p_username), '@')));
  if other is null then
    return 'not_found';
  end if;
  if other = me then
    return 'self';
  end if;

  select * into cur from public.friendships
  where (requester = me and addressee = other) or (requester = other and addressee = me);
  if found then
    if cur.status = 'accepted' then
      return 'already';
    elsif cur.requester = me then
      return 'pending';
    end if;
    -- O outro já tinha pedido: pedir de volta é aceitar.
    update public.friendships set status = 'accepted', accepted_at = now()
    where requester = other and addressee = me;
    return 'accepted';
  end if;

  if (select count(*) from public.friendships where requester = me and status = 'pending') >= 30
  then
    return 'limit';
  end if;
  insert into public.friendships (requester, addressee) values (me, other);
  return 'sent';
end $$;

create or replace function public.respond_friend_request(p_from uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'sem sessão';
  end if;
  if p_accept then
    update public.friendships set status = 'accepted', accepted_at = now()
    where requester = p_from and addressee = me and status = 'pending';
  else
    delete from public.friendships
    where requester = p_from and addressee = me and status = 'pending';
  end if;
end $$;

-- Desfaz a amizade ou cancela um pedido, nos dois sentidos.
create or replace function public.remove_friend(p_other uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'sem sessão';
  end if;
  delete from public.friendships
  where (requester = me and addressee = p_other) or (requester = p_other and addressee = me);
end $$;

-- Amigos e pedidos, com nome e @ (o perfil dos outros não é legível pela RLS).
-- kind: friend | incoming | outgoing. Em pedido enviado e ainda não aceito o nome vem vazio:
-- digitar o @ de alguém não revela o nome da pessoa antes dela aceitar.
create or replace function public.my_friends()
returns table (user_id uuid, name text, username text, kind text, since timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id,
    case when f.status = 'accepted' or f.addressee = auth.uid() then p.name end,
    p.username,
    case
      when f.status = 'accepted' then 'friend'
      when f.addressee = auth.uid() then 'incoming'
      else 'outgoing'
    end,
    coalesce(f.accepted_at, f.created_at)
  from public.friendships f
  join public.profiles p
    on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
  where auth.uid() in (f.requester, f.addressee)
  order by 4, 2;
$$;

-- ---------------------------------------------------------------- ranking
-- Dias com treino concluído entre p_from e p_to (inclusive), da própria pessoa e dos amigos
-- aceitos que também participam. Vazio para quem não participa.
create or replace function public.friend_ranking(p_from date, p_to date)
returns table (user_id uuid, name text, username text, days integer, is_me boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'sem sessão';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 40000 then
    raise exception 'período inválido';
  end if;
  if not coalesce((select share_ranking from public.profiles where id = me), false) then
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
    select p.id, p.name, p.username,
      (select count(distinct ws.done_on)::integer
       from public.workout_sessions ws
       where ws.user_id = p.id and ws.deleted_at is null
         and ws.done_on between p_from and p_to),
      p.id = me
    from members m
    join public.profiles p on p.id = m.id
    where p.share_ranking
    order by 4 desc, 2;
end $$;

revoke execute on function public.send_friend_request(text) from public, anon;
revoke execute on function public.respond_friend_request(uuid, boolean) from public, anon;
revoke execute on function public.remove_friend(uuid) from public, anon;
revoke execute on function public.my_friends() from public, anon;
revoke execute on function public.friend_ranking(date, date) from public, anon;
grant execute on function public.send_friend_request(text) to authenticated;
grant execute on function public.respond_friend_request(uuid, boolean) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.my_friends() to authenticated;
grant execute on function public.friend_ranking(date, date) to authenticated;

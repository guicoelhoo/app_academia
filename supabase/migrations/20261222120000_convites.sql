-- Convite por link (fase 33). Quem abre o link e aceita vira amigo na hora, sem pedido: gerar e
-- mandar o link já é o "sim" de quem convida. Por isso o endereço leva um código sorteado, nunca o
-- @usuário, e o código vence em 14 dias, serve para 20 amizades e pode ser trocado a qualquer hora.
-- Um código por pessoa, para o mesmo link servir num grupo.

create table public.friend_invites (
  user_id uuid primary key references auth.users on delete cascade,
  code text not null unique default replace(gen_random_uuid()::text, '-', ''),
  expires_at timestamptz not null default now() + interval '14 days',
  uses integer not null default 0
);
-- Sem política nenhuma: só as funções abaixo leem e gravam.
alter table public.friend_invites enable row level security;
revoke all on public.friend_invites from public, anon, authenticated;
grant all on public.friend_invites to service_role;

-- Meu convite: o que está valendo, ou um novo se venceu, esgotou, não existe ou eu pedi outro.
create or replace function public.my_invite(p_new boolean default false)
returns table (code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'sem sessão';
  end if;
  insert into public.friend_invites as i (user_id) values (me)
  on conflict (user_id) do update
    set code = excluded.code, expires_at = excluded.expires_at, uses = 0
    where p_new or i.expires_at <= now() or i.uses >= 20;
  return query select i.code, i.expires_at from public.friend_invites i where i.user_id = me;
end $$;

-- Quem convidou, para a página do convite. Só o servidor chama (visitante não consulta o banco).
-- state: ok | self | friend. Código errado, vencido e esgotado dão a mesma resposta: nada.
create or replace function public.invite_info(p_code text, p_viewer uuid default null)
returns table (name text, username text, state text)
language sql stable security definer set search_path = '' as $$
  select split_part(p.name, ' ', 1), p.username,
    case
      when i.user_id = p_viewer then 'self'
      when exists (
        select 1 from public.friendships f
        where f.status = 'accepted'
          and ((f.requester = i.user_id and f.addressee = p_viewer)
            or (f.addressee = i.user_id and f.requester = p_viewer))
      ) then 'friend'
      else 'ok'
    end
  from public.friend_invites i
  join public.profiles p on p.id = i.user_id
  where i.code = p_code and i.expires_at > now() and i.uses < 20;
$$;

-- Aceita o convite. Resultado: accepted | already | self | invalid
create or replace function public.accept_invite(p_code text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  inv public.friend_invites;
begin
  if me is null then
    raise exception 'sem sessão';
  end if;
  -- Trava o convite: dois aceites ao mesmo tempo não passam do limite.
  select * into inv from public.friend_invites
  where code = p_code and expires_at > now() and uses < 20
  for update;
  if not found then
    return 'invalid';
  end if;
  if inv.user_id = me then
    return 'self';
  end if;

  -- Pedido parado entre os dois, em qualquer direção, vira amizade.
  update public.friendships set status = 'accepted', accepted_at = now()
  where status = 'pending'
    and ((requester = me and addressee = inv.user_id)
      or (requester = inv.user_id and addressee = me));
  if not found then
    insert into public.friendships (requester, addressee, status, accepted_at)
    values (inv.user_id, me, 'accepted', now())
    on conflict do nothing;
    if not found then
      return 'already';
    end if;
  end if;
  update public.friend_invites set uses = uses + 1 where user_id = inv.user_id;
  return 'accepted';
end $$;

-- Desfazer uma amizade também derruba o convite de quem desfez: sem isso, a outra pessoa voltaria
-- pelo link antigo. Cancelar um pedido não mexe no convite.
create or replace function public.remove_friend(p_other uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'sem sessão';
  end if;
  if public.is_friend(p_other) then
    delete from public.friend_invites where user_id = me;
  end if;
  delete from public.friendships
  where (requester = me and addressee = p_other) or (requester = p_other and addressee = me);
end $$;

revoke execute on function public.my_invite(boolean) from public, anon;
revoke execute on function public.accept_invite(text) from public, anon;
revoke execute on function public.invite_info(text, uuid) from public, anon, authenticated;
grant execute on function public.my_invite(boolean) to authenticated;
grant execute on function public.accept_invite(text) to authenticated;
grant execute on function public.invite_info(text, uuid) to service_role;

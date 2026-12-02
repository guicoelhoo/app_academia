-- Primeiro acesso (fase 10).
-- profiles.onboarding: respostas (sexo, idade, altura, peso, objetivo, nível, dias, tempo) e as
--   metas que a pessoa confirmou. profiles.onboarded_at: quando terminou.
-- profiles.username_chosen: false quando o @usuário foi gerado (ex.: entrou pelo Google); a
--   pessoa pode trocar UMA vez, no primeiro acesso. Depois disso o @usuário só muda pelo servidor.

alter table public.profiles
  add column if not exists onboarding jsonb,
  add column if not exists onboarded_at timestamptz,
  add column if not exists username_chosen boolean not null default true;

-- Quem já usa o app (Guilherme, Larissa) não passa pelas perguntas.
update public.profiles set onboarded_at = now() where onboarded_at is null;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  wanted text := lower(coalesce(meta ->> 'username', ''));
  clean text := left(lower(regexp_replace(split_part(new.email, '@', 1), '[^a-zA-Z0-9._]', '', 'g')), 24);
  -- rpad completa E corta no tamanho: só completa quando faltar.
  base text := case when length(clean) < 3 then rpad(clean, 3, '0') else clean end;
  uname text;
  chosen boolean := false;
  n int := 0;
begin
  if wanted ~ '^[a-z0-9._]{3,30}$'
     and not exists (select 1 from public.profiles p where p.username = wanted) then
    uname := wanted;
    chosen := true;
  else
    uname := base;
    while exists (select 1 from public.profiles p where p.username = uname) loop
      n := n + 1;
      uname := base || n::text;
    end loop;
  end if;

  insert into public.profiles (id, name, username, terms_accepted_at, username_chosen)
  values (
    new.id,
    left(coalesce(nullif(trim(coalesce(meta ->> 'name', meta ->> 'full_name')), ''), split_part(new.email, '@', 1)), 60),
    uname,
    case when meta ? 'terms' then now() end,
    chosen
  );
  return new;
end $$;

-- O @usuário só muda pelo servidor, com UMA exceção: se ele foi gerado (username_chosen = false),
-- a própria pessoa pode escolher o dela uma vez. Ninguém volta username_chosen para false.
create or replace function public.protect_username()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select auth.role()) <> 'service_role' then
    if new.username_chosen is distinct from old.username_chosen and not new.username_chosen then
      raise exception 'username_chosen não pode voltar';
    end if;
    if new.username is distinct from old.username then
      if old.username_chosen then
        raise exception 'username não pode ser alterado';
      end if;
      new.username_chosen := true;
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

revoke execute on function public.handle_new_user() from anon, authenticated, public;
revoke execute on function public.protect_username() from anon, authenticated, public;

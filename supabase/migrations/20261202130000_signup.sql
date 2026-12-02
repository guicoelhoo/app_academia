-- Cadastro aberto (fase 9).
-- 1) O gatilho que cria o perfil confere o @usuário pedido no cadastro: se for inválido ou já
--    existir, gera um a partir do e-mail com um sufixo numérico (o cadastro nunca falha por isso;
--    a tela de cadastro já confere antes e avisa).
-- 2) Guarda quando a pessoa aceitou os termos e a política de privacidade (LGPD).

alter table public.profiles add column if not exists terms_accepted_at timestamptz;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  wanted text := lower(coalesce(meta ->> 'username', ''));
  clean text := left(lower(regexp_replace(split_part(new.email, '@', 1), '[^a-zA-Z0-9._]', '', 'g')), 24);
  -- rpad completa E corta no tamanho: só completa quando faltar (antes cortava tudo em 3 letras).
  base text := case when length(clean) < 3 then rpad(clean, 3, '0') else clean end;
  uname text;
  n int := 0;
begin
  if wanted ~ '^[a-z0-9._]{3,30}$'
     and not exists (select 1 from public.profiles p where p.username = wanted) then
    uname := wanted;
  else
    uname := base;
    while exists (select 1 from public.profiles p where p.username = uname) loop
      n := n + 1;
      uname := base || n::text;
    end loop;
  end if;

  insert into public.profiles (id, name, username, terms_accepted_at)
  values (
    new.id,
    left(coalesce(nullif(trim(meta ->> 'name'), ''), split_part(new.email, '@', 1)), 60),
    uname,
    case when meta ? 'terms' then now() end
  );
  return new;
end $$;

revoke execute on function public.handle_new_user() from anon, authenticated, public;

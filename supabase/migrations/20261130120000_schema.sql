-- Brasa: schema inicial.
-- Regras gerais
--   * Toda tabela tem user_id e RLS: cada usuário lê e escreve só o que é dele.
--   * Tabelas sincronizadas com o aparelho têm:
--       updated_at  hora da edição no aparelho (decide conflito: vence a mais recente)
--       synced_at   hora em que o servidor gravou (cursor do "pull" incremental)
--       deleted_at  exclusão lógica, para a exclusão também chegar aos outros aparelhos
--   * Chaves naturais (usuário + data, programa + dia) para dois aparelhos não criarem duplicatas.

-- ---------------------------------------------------------------- utilitários
create or replace function public.touch_synced_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- Última escrita vence: uma edição mais antiga que a gravada é ignorada.
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return old;
  end if;
  new.synced_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------- perfis
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (length(name) between 1 and 60),
  username text not null unique check (username ~ '^[a-z0-9._]{3,30}$'),
  avatar_path text,
  updated_at timestamptz not null default now()
);

-- Cria o perfil quando o usuário é criado (pelo painel ou por scripts/create-users.ts).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  base text := lower(regexp_replace(split_part(new.email, '@', 1), '[^a-zA-Z0-9._]', '', 'g'));
begin
  insert into public.profiles (id, name, username)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(new.email, '@', 1)),
    coalesce(nullif(new.raw_user_meta_data ->> 'username', ''), rpad(base, 3, '0'))
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- O usuário edita nome e foto; o @usuário só muda pelo servidor.
create or replace function public.protect_username()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.username is distinct from old.username and (select auth.role()) <> 'service_role' then
    raise exception 'username não pode ser alterado';
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_protect_username
  before update on public.profiles
  for each row execute function public.protect_username();

alter table public.profiles enable row level security;
create policy "perfil: ler o próprio" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "perfil: editar o próprio" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- ---------------------------------------------------------------- programas
-- O JSON do programa é gravado só pela service role (scripts/seed-program.ts). O usuário lê.
create table public.programs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  data jsonb not null,
  schema_version int not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index programs_one_active on public.programs (user_id) where is_active;

alter table public.programs enable row level security;
create policy "programa: ler o próprio" on public.programs
  for select to authenticated using ((select auth.uid()) = user_id);

-- Usado nas políticas abaixo: o programa pertence a quem está logado?
create or replace function public.owns_program(p uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.programs where id = p and user_id = (select auth.uid()));
$$;

-- Estado mutável do bloco: data de início, recuperação de treino e checklist antes do bloco.
create table public.program_state (
  program_id uuid primary key references public.programs on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  start_date date not null,
  makeup jsonb,
  prep jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- registros
create table public.workout_sessions (
  program_id uuid not null references public.programs on delete cascade,
  day_index smallint not null check (day_index between 0 and 27),
  user_id uuid not null references auth.users on delete cascade,
  checked jsonb not null default '{}',
  weights jsonb not null default '{}',
  feel text check (feel in ('easy', 'right', 'brutal')),
  notes text check (length(notes) <= 2000),
  pain boolean not null default false,
  skip_ack boolean not null default false,
  done_on date,
  started_at timestamptz,
  finished_at timestamptz,
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (program_id, day_index)
);

create table public.daily_logs (
  user_id uuid not null references auth.users on delete cascade,
  date date not null,
  slept_well boolean,
  protein_hit boolean,
  water_cups smallint check (water_cups between 0 and 30),
  soreness smallint check (soreness between 1 and 10),
  steps int check (steps between 0 and 100000),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, date)
);

-- Refeição planejada marcada no dia (uma opção por refeição).
create table public.meal_choices (
  user_id uuid not null references auth.users on delete cascade,
  date date not null,
  slot text not null check (length(slot) <= 30),
  option_index smallint not null check (option_index between 0 and 9),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, date, slot)
);

-- Alimento fora do plano.
create table public.extra_foods (
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade,
  date date not null,
  name text not null check (length(name) between 1 and 60),
  kcal numeric(7, 1) not null default 0 check (kcal >= 0),
  p numeric(6, 1) not null default 0 check (p >= 0),
  c numeric(6, 1) not null default 0 check (c >= 0),
  g numeric(6, 1) not null default 0 check (g >= 0),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.body_weights (
  user_id uuid not null references auth.users on delete cascade,
  date date not null,
  kg numeric(5, 2) not null check (kg between 30 and 250),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, date)
);

create table public.prs (
  user_id uuid not null references auth.users on delete cascade,
  key text not null check (length(key) <= 30),
  weight_kg numeric(6, 2) not null check (weight_kg > 0),
  reps smallint,
  date date not null,
  note text,
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, key)
);

create table public.wins (
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade,
  date date not null,
  text text not null check (length(text) between 1 and 280),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.checkins (
  program_id uuid not null references public.programs on delete cascade,
  week smallint not null check (week between 0 and 3),
  user_id uuid not null references auth.users on delete cascade,
  worked text check (length(worked) <= 2000),
  off text check (length(off) <= 2000),
  adjust text check (length(adjust) <= 2000),
  summary jsonb,
  date date not null,
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (program_id, week)
);

-- ---------------------------------------------------------------- gatilhos, índices e RLS das tabelas sincronizadas
do $$
declare
  t text;
begin
  foreach t in array array[
    'program_state', 'workout_sessions', 'daily_logs', 'meal_choices', 'extra_foods',
    'body_weights', 'prs', 'wins', 'checkins'
  ] loop
    execute format(
      'create trigger %1$s_touch before insert or update on public.%1$I
         for each row execute function public.touch_synced_at()', t);
    execute format('create index %1$s_user_synced on public.%1$I (user_id, synced_at)', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "dono: ler" on public.%I for select to authenticated
         using ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "dono: apagar" on public.%I for delete to authenticated
         using ((select auth.uid()) = user_id)', t);
  end loop;

  -- Tabelas sem programa: basta ser o dono.
  foreach t in array array['daily_logs', 'meal_choices', 'extra_foods', 'body_weights', 'prs', 'wins'] loop
    execute format(
      'create policy "dono: inserir" on public.%I for insert to authenticated
         with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "dono: editar" on public.%I for update to authenticated
         using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  end loop;

  -- Tabelas ligadas a um programa: além de ser o dono, o programa precisa ser dele.
  foreach t in array array['program_state', 'workout_sessions', 'checkins'] loop
    execute format(
      'create policy "dono: inserir" on public.%I for insert to authenticated
         with check ((select auth.uid()) = user_id and public.owns_program(program_id))', t);
    execute format(
      'create policy "dono: editar" on public.%I for update to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id and public.owns_program(program_id))', t);
  end loop;
end $$;

create index extra_foods_user_date on public.extra_foods (user_id, date);
create index wins_user_date on public.wins (user_id, date);

-- ---------------------------------------------------------------- fotos de perfil
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 524288, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Caminho: <uid>/avatar.jpg
create policy "avatar: ler o próprio" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatar: enviar o próprio" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatar: trocar o próprio" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatar: apagar o próprio" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Funções internas não são chamáveis pela API.
revoke execute on function public.handle_new_user() from anon, authenticated, public;
revoke execute on function public.touch_synced_at() from anon, authenticated, public;
revoke execute on function public.protect_username() from anon, authenticated, public;
revoke execute on function public.owns_program(uuid) from anon, public;

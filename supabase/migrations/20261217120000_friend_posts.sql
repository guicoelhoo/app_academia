-- Publicações entre amigos (fase 21): foto, legenda e treino do dia, com "Mandou bem" e comentários.
-- Nada é publicado sozinho: só aparece o que a pessoa escolhe publicar, e só para amigos aceitos.
-- Desfazer a amizade fecha as publicações na hora e apaga as reações e comentários entre os dois.

-- É minha amizade aceita? Só responde sobre quem está logado.
create or replace function public.is_friend(p_other uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester = auth.uid() and f.addressee = p_other)
        or (f.addressee = auth.uid() and f.requester = p_other))
  );
$$;

-- ---------------------------------------------------------------- tabelas
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  caption text check (char_length(caption) between 1 and 280),
  workout text check (char_length(workout) between 1 and 80),
  photo_path text unique,
  -- largura ÷ altura, para a tela reservar o espaço antes de a foto chegar
  photo_ratio real check (photo_ratio between 0.3 and 3.5),
  created_at timestamptz not null default now(),
  check (caption is not null or photo_path is not null),
  check ((photo_path is null) = (photo_ratio is null)),
  check (photo_path is null or split_part(photo_path, '/', 1) = user_id::text)
);
create index posts_user_created on public.posts (user_id, created_at desc);

create or replace function public.can_see_post(p_post uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.posts p
    where p.id = p_post and (p.user_id = auth.uid() or public.is_friend(p.user_id))
  );
$$;

create table public.post_likes (
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index post_likes_user on public.post_likes (user_id);

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 300),
  created_at timestamptz not null default now()
);
create index post_comments_post on public.post_comments (post_id, created_at);
create index post_comments_user on public.post_comments (user_id);

alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_comments enable row level security;

create policy "publicação: ver as minhas e as dos amigos" on public.posts
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_friend(user_id));
create policy "publicação: publicar em meu nome" on public.posts for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "publicação: apagar a minha" on public.posts for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "reação: ver onde vejo a publicação" on public.post_likes for select to authenticated
  using (public.can_see_post(post_id));
create policy "reação: reagir em meu nome" on public.post_likes for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_see_post(post_id));
create policy "reação: tirar a minha" on public.post_likes for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "comentário: ver onde vejo a publicação" on public.post_comments
  for select to authenticated using (public.can_see_post(post_id));
create policy "comentário: comentar em meu nome" on public.post_comments
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_see_post(post_id));
-- Quem publicou também pode apagar comentário dos outros na própria publicação.
create policy "comentário: apagar o meu ou na minha publicação" on public.post_comments
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid())
    )
  );

-- Sem update (publicação não muda depois de vista) e sem escolher a data de criação.
revoke all on public.posts, public.post_likes, public.post_comments from anon, authenticated;
grant select, delete on public.posts, public.post_likes, public.post_comments to authenticated;
grant insert (id, user_id, caption, workout, photo_path, photo_ratio) on public.posts
  to authenticated;
grant insert (post_id, user_id) on public.post_likes to authenticated;
grant insert (post_id, user_id, body) on public.post_comments to authenticated;
grant all on public.posts, public.post_likes, public.post_comments to service_role;

-- Teto diário, para um erro ou abuso não encher o armazenamento gratuito.
create or replace function public.limit_posts()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.posts
      where user_id = new.user_id and created_at > now() - interval '1 day') >= 20 then
    raise exception 'limite de publicações do dia' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger posts_limit before insert on public.posts
  for each row execute function public.limit_posts();

-- Fim da amizade: some o que um deixou nas publicações do outro.
create or replace function public.clear_interactions()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.post_likes l using public.posts p
  where p.id = l.post_id
    and ((p.user_id = old.requester and l.user_id = old.addressee)
      or (p.user_id = old.addressee and l.user_id = old.requester));
  delete from public.post_comments c using public.posts p
  where p.id = c.post_id
    and ((p.user_id = old.requester and c.user_id = old.addressee)
      or (p.user_id = old.addressee and c.user_id = old.requester));
  return old;
end $$;
create trigger friendships_clear after delete on public.friendships
  for each row when (old.status = 'accepted') execute function public.clear_interactions();

-- ---------------------------------------------------------------- leitura com nomes
-- O perfil dos outros não é legível pela RLS; estas funções devolvem só nome e @ de quem publicou,
-- reagiu ou comentou onde a pessoa logada já pode ver.
create or replace function public.friend_feed(p_before timestamptz default null, p_limit integer default 10)
returns table (
  id uuid, user_id uuid, name text, username text, is_me boolean,
  caption text, workout text, photo_path text, photo_ratio real, created_at timestamptz,
  likes integer, liked boolean, liked_by text[], comments integer
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.user_id, pr.name, pr.username, p.user_id = auth.uid(),
    p.caption, p.workout, p.photo_path, p.photo_ratio, p.created_at,
    (select count(*)::integer from public.post_likes l where l.post_id = p.id),
    exists (select 1 from public.post_likes l where l.post_id = p.id and l.user_id = auth.uid()),
    array(
      select lp.name from public.post_likes l
      join public.profiles lp on lp.id = l.user_id
      where l.post_id = p.id and l.user_id <> auth.uid()
      order by l.created_at limit 2
    ),
    (select count(*)::integer from public.post_comments c where c.post_id = p.id)
  from public.posts p
  join public.profiles pr on pr.id = p.user_id
  where (p.user_id = auth.uid() or public.is_friend(p.user_id))
    and (p_before is null or p.created_at < p_before)
  order by p.created_at desc
  limit least(greatest(coalesce(p_limit, 10), 1), 30);
$$;

create or replace function public.post_thread(p_post uuid)
returns table (
  id uuid, user_id uuid, name text, username text, body text, created_at timestamptz,
  can_delete boolean
)
language sql stable security definer set search_path = '' as $$
  select c.id, c.user_id, pr.name, pr.username, c.body, c.created_at,
    auth.uid() in (c.user_id, p.user_id)
  from public.post_comments c
  join public.posts p on p.id = c.post_id
  join public.profiles pr on pr.id = c.user_id
  where c.post_id = p_post and public.can_see_post(p_post)
  order by c.created_at
  limit 200;
$$;

-- Foto de perfil dos amigos aceitos (e a minha), para as telas de Amigos.
create or replace function public.friend_avatars()
returns table (user_id uuid, avatar_path text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.avatar_path from public.profiles p
  where p.avatar_path is not null and (p.id = auth.uid() or public.is_friend(p.id));
$$;

revoke execute on function public.is_friend(uuid) from public, anon;
revoke execute on function public.can_see_post(uuid) from public, anon;
revoke execute on function public.limit_posts() from public, anon, authenticated;
revoke execute on function public.clear_interactions() from public, anon, authenticated;
revoke execute on function public.friend_feed(timestamptz, integer) from public, anon;
revoke execute on function public.post_thread(uuid) from public, anon;
revoke execute on function public.friend_avatars() from public, anon;
grant execute on function public.is_friend(uuid) to authenticated;
grant execute on function public.can_see_post(uuid) to authenticated;
grant execute on function public.friend_feed(timestamptz, integer) to authenticated;
grant execute on function public.post_thread(uuid) to authenticated;
grant execute on function public.friend_avatars() to authenticated;

-- ---------------------------------------------------------------- arquivos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('posts', 'posts', false, 1572864, array['image/jpeg'])
on conflict (id) do nothing;

-- Caminho: <uid>/<id da publicação>.jpg. O amigo só abre a foto de uma publicação que ele vê
-- (a consulta a posts passa pela RLS de posts).
create policy "foto do treino: ler a minha e a dos amigos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'posts'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (select 1 from public.posts p where p.photo_path = objects.name)
    )
  );
create policy "foto do treino: enviar a própria" on storage.objects for insert to authenticated
  with check (bucket_id = 'posts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "foto do treino: apagar a própria" on storage.objects for delete to authenticated
  using (bucket_id = 'posts' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "avatar: ler o dos amigos" on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and exists (select 1 from public.friend_avatars() a where a.avatar_path = objects.name)
  );

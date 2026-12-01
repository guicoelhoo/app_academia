-- Bioimpedância: uma medição por dia (balança segmentada, relatório do app Unique Health).
-- Só valores medidos; estimativas e conselhos do app da balança ficam em `extra`, sem uso na tela.
-- Não é apagada ao zerar o programa: composição corporal acompanha a pessoa, não o bloco.

create table public.body_scans (
  user_id uuid not null references auth.users on delete cascade,
  date date not null,
  weight_kg numeric(5, 2) not null check (weight_kg between 30 and 250),
  fat_kg numeric(5, 2) check (fat_kg between 0 and 200),
  fat_pct numeric(4, 1) check (fat_pct between 0 and 80),
  muscle_kg numeric(5, 2) check (muscle_kg between 0 and 150),
  fat_free_kg numeric(5, 2) check (fat_free_kg between 0 and 200),
  water_kg numeric(5, 2) check (water_kg between 0 and 150),
  protein_kg numeric(5, 2) check (protein_kg between 0 and 50),
  mineral_kg numeric(4, 2) check (mineral_kg between 0 and 20),
  visceral numeric(4, 1) check (visceral between 0 and 60),
  subcutaneous_kg numeric(5, 2) check (subcutaneous_kg between 0 and 200),
  bmr_kcal smallint check (bmr_kcal between 500 and 5000),
  bmi numeric(4, 1) check (bmi between 5 and 80),
  -- Por região: { "fat": { "la", "ra", "tr", "ll", "rl" }, "muscle": { ... } } em kg.
  segments jsonb,
  extra jsonb,
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, date)
);

create trigger body_scans_touch before insert or update on public.body_scans
  for each row execute function public.touch_synced_at();
create index body_scans_user_synced on public.body_scans (user_id, synced_at);

alter table public.body_scans enable row level security;
create policy "dono: ler" on public.body_scans for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "dono: inserir" on public.body_scans for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "dono: editar" on public.body_scans for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono: apagar" on public.body_scans for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.body_scans to authenticated;
grant all on public.body_scans to service_role;

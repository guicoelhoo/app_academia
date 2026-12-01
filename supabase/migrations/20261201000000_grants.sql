-- Permissões explícitas nas tabelas.
-- Projetos novos do Supabase não expõem tabelas à API por padrão; aqui dizemos exatamente
-- o que cada papel pode fazer. A RLS continua decidindo QUAIS linhas.
--   anon           nada (visitante não lê nem grava)
--   authenticated  o necessário para o app
--   service_role   tudo (scripts do servidor)

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant usage on schema public to authenticated, service_role;

grant select, update on public.profiles to authenticated;
grant select on public.programs to authenticated;

grant select, insert, update, delete on
  public.program_state,
  public.workout_sessions,
  public.daily_logs,
  public.meal_choices,
  public.extra_foods,
  public.body_weights,
  public.prs,
  public.wins,
  public.checkins
to authenticated;

grant all on all tables in schema public to service_role;
grant execute on function public.owns_program(uuid) to authenticated;

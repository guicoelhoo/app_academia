-- "Zerar programa" (Perfil → Configurações): apaga os registros do usuário e recomeça o bloco
-- numa nova data, tudo numa transação só. Exclusão lógica (deleted_at), para chegar aos outros
-- aparelhos pela sincronização. Roda com as permissões de quem chama: a RLS continua valendo.

create or replace function public.reset_program(p_program uuid, p_start date)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  t text;
begin
  if uid is null or not public.owns_program(p_program) then
    raise exception 'programa não encontrado';
  end if;

  update public.workout_sessions set deleted_at = now(), updated_at = now()
    where program_id = p_program and deleted_at is null;
  update public.checkins set deleted_at = now(), updated_at = now()
    where program_id = p_program and deleted_at is null;

  foreach t in array array[
    'daily_logs', 'meal_choices', 'extra_foods', 'body_weights', 'prs', 'wins'
  ] loop
    execute format(
      'update public.%I set deleted_at = now(), updated_at = now()
         where user_id = $1 and deleted_at is null', t)
      using uid;
  end loop;

  insert into public.program_state (program_id, user_id, start_date, makeup, prep, updated_at)
  values (p_program, uid, p_start, null, '{}', now())
  on conflict (program_id) do update
    set start_date = excluded.start_date, makeup = null, prep = '{}', updated_at = now();
end $$;

revoke execute on function public.reset_program(uuid, date) from anon, public;
grant execute on function public.reset_program(uuid, date) to authenticated;

-- Montador de treino (fase 11): troca o programa ativo numa transação só.
-- Desativa o anterior (fica guardado), cria o novo e o estado do bloco. Só o servidor (service_role)
-- chama: a ação do app confere quem é a pessoa e valida o programa antes.

create or replace function public.activate_program(p_user uuid, p_data jsonb, p_start date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  pid uuid;
begin
  update public.programs set is_active = false where user_id = p_user and is_active;
  insert into public.programs (user_id, data, schema_version, is_active)
  values (p_user, p_data, coalesce((p_data ->> 'version')::int, 1), true)
  returning id into pid;
  insert into public.program_state (program_id, user_id, start_date, updated_at)
  values (pid, p_user, p_start, now());
  return pid;
end $$;

revoke execute on function public.activate_program(uuid, jsonb, date) from public, anon, authenticated;
grant execute on function public.activate_program(uuid, jsonb, date) to service_role;

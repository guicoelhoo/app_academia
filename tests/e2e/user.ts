// Usuário fictício do teste sem internet: criado do zero a cada rodada no Supabase LOCAL e apagado
// no fim. Usa só o perfil e as fichas de exemplo que já são públicos (scripts/program).
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { addDays, isoOf, programDow } from "../../src/domain/dates";
import { buildProgram } from "../../src/domain/program/build";
import { UPPER_LOWER_4S } from "../../scripts/program/upper-lower-4s";
import { localSupabase } from "../rls/setup";

export type DayKind = "treino" | "descanso";

/** A semana das fichas, girada para hoje cair num treino ou num descanso, em qualquer dia. */
function weekFrom(kind: DayKind, today: string) {
  const week = UPPER_LOWER_4S.weekPattern;
  const first = kind === "treino" ? 0 : week.indexOf(null);
  return week.map((_, i) => week[(first + i - programDow(today) + 7) % 7]);
}

export function offlineProgram(kind: DayKind, today: string) {
  // O bloco dura 4 semanas: começa sempre na segunda desta semana, para nunca estar vencido.
  const startDate = addDays(today, -programDow(today));
  const example = JSON.parse(readFileSync("scripts/program/athlete.example.json", "utf8"));
  return buildProgram(
    { ...UPPER_LOWER_4S, weekPattern: weekFrom(kind, today) },
    { ...example, startDate },
    { faithful: true },
  );
}

export async function createOfflineUser(kind: DayKind) {
  const { url, secret } = localSupabase(); // recusa qualquer banco que não seja o local
  const admin = createClient(url, secret, { auth: { persistSession: false } });
  const username = `offline_${kind}`;
  const email = `${username}@example.test`;
  const password = randomUUID();

  // Sobra de uma rodada interrompida.
  const { data: old } = await admin.from("profiles").select("id").eq("username", username);
  for (const { id } of old ?? []) await admin.auth.admin.deleteUser(id);

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name: "Teste Offline", username },
  });
  if (error) throw error;
  const id = data.user.id;
  const remove = async () => {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw error;
  };

  try {
    // Já passou pelo primeiro acesso: o que se testa aqui é o uso do dia a dia.
    const now = new Date().toISOString();
    const profile = await admin
      .from("profiles")
      .update({ onboarded_at: now, terms_accepted_at: now })
      .eq("id", id);
    if (profile.error) throw profile.error;

    const program = offlineProgram(kind, isoOf(new Date()));
    const row = await admin
      .from("programs")
      .insert({ user_id: id, data: program, schema_version: program.version, is_active: true })
      .select("id")
      .single();
    if (row.error) throw row.error;
    const state = await admin.from("program_state").insert({
      program_id: row.data.id,
      user_id: id,
      start_date: program.startDate,
      updated_at: now,
    });
    if (state.error) throw state.error;
  } catch (e) {
    await remove();
    throw e;
  }
  return { username, password, remove };
}

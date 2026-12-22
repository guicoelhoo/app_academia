"use server";
// Salva o treino montado no app. Tudo é conferido aqui: quem é a pessoa (cookie), se ela ainda não
// tem programa, o formato e os limites do plano, a data de início. O programa é gerado no servidor
// (o navegador não manda minutos nem recordes) e entra numa transação só (activate_program).
import { addDays, diffDays, parseISO } from "@/domain/dates";
import { composeProgram } from "@/domain/builder/compose";
import { planSchema } from "@/domain/builder/generate";
import { onboardingSchema } from "@/domain/targets";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

export type SaveResult = { ok: true; warnings: string[] } | { ok: false; error: string };

export async function saveMyProgram(input: {
  plan: unknown;
  startDate: string;
  today: string;
}): Promise<SaveResult> {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: "Sua sessão expirou. Entre de novo." };
  const uid = auth.user.id;
  const admin = supabaseAdmin();

  // v1: só quem ainda não tem programa (não substitui o plano de ninguém por engano).
  const { data: active } = await admin
    .from("programs")
    .select("id")
    .eq("user_id", uid)
    .eq("is_active", true)
    .maybeSingle();
  if (active) return { ok: false, error: "Você já tem um treino ativo." };

  const plan = planSchema.safeParse(input.plan);
  if (!plan.success) return { ok: false, error: "Confira o treino: algum campo ficou inválido." };

  // "Hoje" vem do aparelho (fuso da pessoa), mas não pode fugir mais de 1 dia do servidor.
  const serverToday = new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.today) || Math.abs(diffDays(serverToday, input.today)) > 1)
    return { ok: false, error: "A data do aparelho parece errada. Confira o relógio." };
  const start = input.startDate;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(start) ||
    parseISO(start).getDay() !== 1 ||
    start < addDays(input.today, -6) ||
    start > addDays(input.today, 13)
  )
    return { ok: false, error: "O bloco começa numa segunda-feira: esta ou a próxima." };

  const { data: profile } = await admin
    .from("profiles")
    .select("name, onboarding")
    .eq("id", uid)
    .single();
  const onboarding = onboardingSchema.safeParse(profile?.onboarding);
  if (!profile || !onboarding.success)
    return { ok: false, error: "Termine o primeiro acesso antes de montar o treino." };

  let built;
  try {
    built = composeProgram({
      plan: plan.data,
      onboarding: onboarding.data,
      name: profile.name,
      startDate: start,
      today: input.today,
    });
  } catch {
    return { ok: false, error: "Não deu para montar esse treino. Revise as fichas." };
  }

  const { data: programId, error } = await admin.rpc("activate_program", {
    p_user: uid,
    p_data: built.program,
    p_start: start,
  });
  if (error) return { ok: false, error: "Não deu para salvar agora. Tente de novo em instantes." };
  // Quem começa hoje abre o app com o primeiro treino pronto, mesmo que hoje fosse descanso. Se
  // isto falhar nada se perde: o Início ainda oferece "Treinar hoje".
  if (start <= input.today) {
    const idx = built.program.weekPattern.findIndex((c) => c && c !== "EX");
    await admin
      .from("program_state")
      .update({ makeup: { date: input.today, idx } })
      .eq("program_id", programId);
  }
  return { ok: true, warnings: built.warnings };
}

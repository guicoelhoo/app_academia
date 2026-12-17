"use server";
// Começa o próximo bloco. Tudo é conferido aqui: quem é a pessoa (cookie), se o programa que ela
// vê ainda é o ativo, o formato do pedido e a data. O programa novo é montado no servidor a partir
// do atual e entra por activate_program, que guarda o antigo com os registros dele.
import { z } from "zod";
import { composeProgram } from "@/domain/builder/compose";
import { planSchema } from "@/domain/builder/generate";
import { LIB } from "@/domain/builder/library";
import { diffDays } from "@/domain/dates";
import { nextProgram, onboardingFor, startOptions, withExercises } from "@/domain/nextBlock";
import { programSchema, type Program } from "@/domain/program/schema";
import type { Sessions } from "@/domain/types";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

export type NextBlockResult = { ok: true } | { ok: false; error: string };

const input = z.object({
  programId: z.uuid(),
  startDate: z.iso.date(),
  today: z.iso.date(),
  choice: z.discriminatedUnion("kind", [
    z.object({
      kind: z.literal("repeat"),
      swaps: z.record(
        z.string().regex(/^[a-z]{2}\d+$/),
        z.string().refine((k) => Object.hasOwn(LIB, k)),
      ),
    }),
    z.object({ kind: z.literal("plan"), plan: planSchema }),
  ]),
});
export type NextBlockInput = z.input<typeof input>;

const fail = (error: string): NextBlockResult => ({ ok: false, error });

export async function startNextBlock(raw: NextBlockInput): Promise<NextBlockResult> {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail("Sua sessão expirou. Entre de novo.");
  const uid = auth.user.id;

  const parsed = input.safeParse(raw);
  if (!parsed.success) return fail("Confira o treino: algum campo ficou inválido.");
  const { programId, startDate, today, choice } = parsed.data;
  // "Hoje" vem do aparelho (fuso da pessoa), mas não pode fugir mais de 1 dia do servidor.
  if (Math.abs(diffDays(new Date().toISOString().slice(0, 10), today)) > 1)
    return fail("A data do aparelho parece errada. Confira o relógio.");
  if (!startOptions(today).includes(startDate))
    return fail("O bloco começa numa segunda-feira, a partir de hoje.");

  const admin = supabaseAdmin();
  const { data: active, error: e1 } = await admin
    .from("programs")
    .select("id, data")
    .eq("user_id", uid)
    .eq("is_active", true)
    .maybeSingle();
  if (e1) return fail("Não deu para ler o treino atual. Tente de novo em instantes.");
  // Dois toques ou outro aparelho: o bloco novo já começou.
  if (!active || active.id !== programId)
    return fail("O seu treino mudou em outro lugar. Feche e abra o app para ver o atual.");
  const prev = programSchema.safeParse(active.data);
  if (!prev.success) return fail("O treino atual está num formato inválido.");

  const [sess, weights, profile] = await Promise.all([
    admin
      .from("workout_sessions")
      .select("day_index, checked, weights, done_on")
      .eq("user_id", uid)
      .eq("program_id", programId)
      .is("deleted_at", null),
    admin
      .from("body_weights")
      .select("date, kg")
      .eq("user_id", uid)
      .is("deleted_at", null)
      .order("date", { ascending: false })
      .limit(1),
    admin.from("profiles").select("name, onboarding").eq("id", uid).single(),
  ]);
  if (sess.error || weights.error || profile.error)
    return fail("Não deu para ler seus registros. Tente de novo em instantes.");
  if (sess.data.some((r) => r.done_on && r.done_on >= startDate))
    return fail("Você já treinou nessa data. Escolha a segunda-feira seguinte.");

  const sessions: Sessions = Object.fromEntries(
    sess.data.map((r) => [
      r.day_index,
      { checked: r.checked ?? {}, weights: r.weights ?? {}, doneOn: r.done_on },
    ]),
  );
  let data: Program;
  try {
    let next: Program;
    if (choice.kind === "repeat") next = withExercises(prev.data, choice.swaps);
    else {
      const built = composeProgram({
        plan: choice.plan,
        onboarding: onboardingFor(profile.data.onboarding, prev.data),
        name: profile.data.name,
        startDate,
        today,
      }).program;
      // Muda o treino; nutrição, dados do atleta e recordes acompanhados continuam.
      next = {
        ...built,
        nutrition: prev.data.nutrition,
        athlete: {
          ...prev.data.athlete,
          split: built.athlete.split,
          days: built.athlete.days,
        },
        prs: [
          ...built.prs.map((p) => prev.data.prs.find((x) => x.key === p.key) ?? p),
          ...prev.data.prs.filter((x) => !built.prs.some((p) => p.key === x.key)),
        ],
      };
    }
    const w = weights.data[0];
    data = programSchema.parse(
      nextProgram({
        prev: prev.data,
        sessions,
        next,
        startDate,
        weight: w ? { kg: Number(w.kg), date: w.date } : null,
      }),
    );
  } catch {
    return fail("Não deu para montar o próximo bloco. Revise os exercícios.");
  }

  const { error } = await admin.rpc("activate_program", {
    p_user: uid,
    p_data: data,
    p_start: startDate,
  });
  if (error) return fail("Não deu para salvar agora. Tente de novo em instantes.");
  return { ok: true };
}

// Metas sugeridas no primeiro acesso. São só um ponto de partida: a pessoa edita antes de salvar.
// Metabolismo basal pela fórmula de Mifflin-St Jeor, vezes o fator de atividade dos dias de treino,
// ajustado ao objetivo. Proteína por kg de peso, gordura em 25% das calorias, carbo no resto.
import { z } from "zod";
import { parseNumber } from "./format";

export const SEXES = ["m", "f", "x"] as const;
export const GOALS = ["cut", "gain", "maintain", "health"] as const;
export const LEVELS = ["beginner", "intermediate", "advanced"] as const;

export const SEX_LABEL = { m: "Masculino", f: "Feminino", x: "Prefiro não dizer" } as const;
export const GOAL_LABEL = {
  cut: "Perder gordura",
  gain: "Ganhar massa",
  maintain: "Ganhar força mantendo o peso",
  health: "Saúde e condicionamento",
} as const;
export const LEVEL_LABEL = {
  beginner: "Iniciante",
  intermediate: "Intermediário",
  advanced: "Avançado",
} as const;

export const bodySchema = z.object({
  sex: z.enum(SEXES),
  age: z.number().int().min(13).max(100),
  heightCm: z.number().min(120).max(230),
  weightKg: z.number().min(30).max(250),
  goal: z.enum(GOALS),
  level: z.enum(LEVELS),
  days: z.number().int().min(1).max(7),
  sessionMin: z.number().int().min(20).max(180),
});
export type Body = z.infer<typeof bodySchema>;

/**
 * Idade, altura e peso como a pessoa digita: vírgula ou ponto, e altura também em metros ("1,70").
 * O erro diz qual campo está fora do normal.
 */
export function parseMeasures(t: {
  age?: string;
  heightCm?: string;
  weightKg?: string;
}):
  { ok: true; value: Pick<Body, "age" | "heightCm" | "weightKg"> } | { ok: false; error: string } {
  // Só números: "7o" ou "70kg" não viram 7 nem 70 em silêncio.
  const num = (v = "") => (/^\d+([.,]\d+)?$/.test(v.trim()) ? parseNumber(v.trim()) : null);
  const age = num(t.age);
  const h = num(t.heightCm);
  const kg = num(t.weightKg);
  const heightCm = h == null ? null : Math.round(h < 3 ? h * 100 : h);
  const { shape } = bodySchema;
  if (!shape.age.safeParse(age).success)
    return { ok: false, error: "Confira a idade: de 13 a 100 anos." };
  if (!shape.heightCm.safeParse(heightCm).success)
    return { ok: false, error: "Confira a altura: de 120 a 230 cm." };
  if (!shape.weightKg.safeParse(kg).success)
    return { ok: false, error: "Confira o peso: de 30 a 250 kg." };
  return {
    ok: true,
    value: { age: age!, heightCm: heightCm!, weightKg: Math.round(kg! * 10) / 10 },
  };
}

export const targetsSchema = z.object({
  kcal: z.number().int().min(1000).max(6000),
  kcalMin: z.number().int(),
  kcalMax: z.number().int(),
  p: z.number().int().min(30).max(400),
  c: z.number().int().min(0).max(900),
  g: z.number().int().min(20).max(300),
  water: z.number().int().min(4).max(24), // copos de 250 ml
  steps: z.number().int().min(1000).max(40000),
});
export type Targets = z.infer<typeof targetsSchema>;

/** O que fica gravado em profiles.onboarding. */
export const onboardingSchema = z.object({ body: bodySchema, targets: targetsSchema });
export type Onboarding = z.infer<typeof onboardingSchema>;

const round = (v: number, step: number) => Math.round(v / step) * step;

/** Metabolismo basal (kcal/dia). "Prefiro não dizer" usa a média dos dois ajustes. */
export function bmr({ sex, age, heightCm, weightKg }: Body): number {
  const s = sex === "m" ? 5 : sex === "f" ? -161 : -78;
  return 10 * weightKg + 6.25 * heightCm - 5 * age + s;
}

/** Fator de atividade pelos dias de treino na semana. */
export const activityFactor = (days: number) =>
  days <= 1 ? 1.2 : days <= 3 ? 1.375 : days <= 5 ? 1.55 : 1.725;

const GOAL_FACTOR = { cut: 0.8, gain: 1.1, maintain: 1, health: 1 } as const;
const PROTEIN_PER_KG = { cut: 2, gain: 1.8, maintain: 1.8, health: 1.6 } as const;

export function suggestTargets(b: Body): Targets {
  const kcal = round(bmr(b) * activityFactor(b.days) * GOAL_FACTOR[b.goal], 50);
  const p = round(b.weightKg * PROTEIN_PER_KG[b.goal], 5);
  const g = round((kcal * 0.25) / 9, 1);
  const c = Math.max(0, round((kcal - p * 4 - g * 9) / 4, 1));
  const water = Math.min(16, Math.max(6, Math.round((b.weightKg * 35) / 250)));
  return { kcal, kcalMin: kcal - 75, kcalMax: kcal + 75, p, c, g, water, steps: 8000 };
}

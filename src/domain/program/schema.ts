// Formato do PROGRAM (fixo) validado com Zod. É o mesmo para qualquer usuário:
// o seed do Guilherme hoje e o da Larissa depois passam por aqui.
import { z } from "zod";

const iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "data ISO YYYY-MM-DD");

// "EX" é bônus (some se a fila atrasar); os outros são principais. "UC" e "LC" existem para quem
// importa uma ficha com 5 ou 6 treinos diferentes.
export const WORKOUT_CODES = ["UA", "LA", "EX", "UB", "LB", "UC", "LC"] as const;
export const workoutCode = z.enum(WORKOUT_CODES);
export type WorkoutCode = z.infer<typeof workoutCode>;

/** IDs que já existiram e não podem voltar (podem estar em registros antigos). */
export const RETIRED_EXERCISE_IDS = ["ua2", "ua6", "la5", "ex2", "ex4", "ex5", "ub2", "ub5", "lb6"];

export const MUSCLE_GROUPS = [
  "Costas",
  "Ombros",
  "Bíceps",
  "Tríceps",
  "Peito",
  "Abdômen",
  "Quadríceps",
  "Posterior",
  "Glúteo",
  "Panturrilha",
  "Lombar",
  "Cardio",
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export const EXERCISE_ICONS = [
  "barbell",
  "dumbbell",
  "cable",
  "machine",
  "body",
  "cardio",
] as const;

const weekPrescription = z.object({
  s: z.number().int().min(1), // séries
  r: z.string().min(1), // reps (texto: "8", "10–12 por perna", "20 min")
  rpe: z.number().min(1).max(10),
  xl: z.number().int().min(1).optional(), // séries extras só da esquerda
});

export const exerciseSchema = z.object({
  id: z.string().regex(/^[a-z]{2}\d+$/),
  name: z.string().min(1),
  rest: z.string().min(1),
  pr: z.string().optional(),
  cue: z.string().optional(),
  uni: z.boolean().optional(),
  cardio: z.boolean().optional(),
  w: z.array(weekPrescription).length(4),
  g: z.enum(MUSCLE_GROUPS),
  ico: z.enum(EXERCISE_ICONS),
});
export type Exercise = z.infer<typeof exerciseSchema>;
export type WeekPrescription = z.infer<typeof weekPrescription>;

const templateBase = z.object({
  name: z.string(),
  title: z.string(),
  kind: z.enum(["upper", "lower", "extra"]),
  cns: z.enum(["baixo", "médio", "alto"]),
  bonus: z.boolean().optional(),
  main: z.array(exerciseSchema).min(1),
  acc: z.array(exerciseSchema),
  warmup: z.array(z.string()).min(1),
  cooldown: z.array(z.string()).min(1),
  /** Duração por semana informada pelo treinador; quando existe, vale no lugar da estimativa. */
  plannedMinutes: z.array(z.number().positive()).length(4).optional(),
});
export const templateSchema = templateBase.extend({
  minutes: z.array(z.number()).length(4), // estimativa calculada pelo gerador
});
export type Template = z.infer<typeof templateSchema>;

const mealOption = z.object({
  n: z.string(),
  i: z.string(),
  kcal: z.number(),
  p: z.number(),
  c: z.number(),
  g: z.number(),
});
export const nutritionSchema = z.object({
  protein: z.number(),
  proteinRange: z.string(),
  kcal: z.string(),
  kcalNote: z.string(),
  water: z.number().int().min(1),
  waterUnit: z.string(),
  steps: z.string(),
  pre: z.string(),
  post: z.string(),
  always: z.array(z.string()),
  rarely: z.array(z.string()),
  targets: z.object({
    kcal: z.number(),
    kcalMin: z.number(),
    kcalMax: z.number(),
    p: z.number(),
    c: z.number(),
    g: z.number(),
  }),
  stepsGoal: z.number().int(),
  mealsNote: z.string(),
  meals: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      time: z.string(),
      opts: z.array(mealOption).min(1),
    }),
  ),
});

export const recoverySchema = z.object({
  sleep: z.string(), // não aparece mais no app; fica pelas fichas já gravadas
  offDay: z.string(),
  flows: z
    .array(z.object({ name: z.string(), min: z.number(), items: z.array(z.string()) }))
    .min(1),
  deload: z.string(),
});

const weekSchema = z.object({
  n: z.number(),
  theme: z.string(),
  rpe: z.string(),
  note: z.string(),
});

/** Parte pública do programa: fichas e regras, sem dado pessoal. */
export const programBaseSchema = z.object({
  version: z.literal(1),
  weekPattern: z.array(workoutCode.nullable()).length(7), // índice 0 = segunda
  weeks: z.array(weekSchema).length(4),
  // Só as fichas usadas (um programa "Corpo inteiro" tem 3). O tipo segue indexado pelos
  // códigos: quem lê sempre usa um código que veio do weekPattern.
  templates: z
    .partialRecord(workoutCode, templateBase)
    .transform((t) => t as Record<WorkoutCode, z.infer<typeof templateBase>>),
  rpeExplain: z.string(),
  prs: z.array(z.object({ key: z.string(), name: z.string() })),
  nutrition: nutritionSchema,
  recovery: recoverySchema,
});
export type ProgramBase = z.infer<typeof programBaseSchema>;

const prStart = z.object({
  key: z.string(),
  w: z.number().positive(),
  r: z.number().int().nullable().optional(),
  d: iso,
  note: z.string().optional(),
});

/** Parte privada: quem é o atleta e de onde ele parte. */
export const athleteProfileSchema = z.object({
  name: z.string(),
  subtitle: z.string(),
  startDate: iso,
  athlete: z.object({
    first: z.string(),
    full: z.string(),
    goal: z.string(),
    level: z.string(),
    equipment: z.string(),
    split: z.string(),
    days: z.string(),
    sessionMin: z.number().int().positive(),
    startWeight: z.number().positive(),
    startWeightDate: iso,
    priorities: z.string(),
    accommodations: z.array(z.string()),
  }),
  prs: z.array(prStart),
});
export type AthleteProfile = z.infer<typeof athleteProfileSchema>;

/** Programa completo, como fica gravado em `programs.data`. */
export const programSchema = programBaseSchema.extend({
  name: z.string(),
  subtitle: z.string(),
  startDate: iso,
  athlete: athleteProfileSchema.shape.athlete,
  /** Dia em que a pessoa entrou no bloco: antes dele nada conta como falta (ver schedule.ts). */
  joinedDate: iso.optional(),
  /** Carga de partida por exercício, vinda do bloco anterior (ver nextBlock.ts). */
  startLoads: z.record(z.string(), z.number().positive()).optional(),
  /** Soma dos blocos anteriores, para as conquistas não zerarem (ver recap.ts). */
  history: z
    .object({
      workouts: z.number().int().min(0),
      volume: z.number().min(0),
      weeks: z.number().int().min(0),
      blocks: z.number().int().min(0),
    })
    .optional(),
  templates: z
    .partialRecord(workoutCode, templateSchema)
    .transform((t) => t as Record<WorkoutCode, Template>),
  prs: z.array(
    z.object({
      key: z.string(),
      name: z.string(),
      w: z.number().positive().nullable(),
      r: z.number().int().nullable().optional(),
      d: iso.optional(),
      note: z.string().optional(),
    }),
  ),
});
export type Program = z.infer<typeof programSchema>;

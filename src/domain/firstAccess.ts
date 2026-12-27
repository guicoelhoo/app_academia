// Rascunhos do primeiro acesso, guardados no aparelho até a pessoa terminar. Um formato antigo ou
// estragado é ignorado (volta ao começo) em vez de travar a tela.
import { z } from "zod";
import { IMPORTED, planSchema } from "./builder/generate";
import { TEMPLATE } from "./builder/templates";
import { bodySchema, targetsSchema } from "./targets";

const STEP_IDS = [
  "terms",
  "username",
  "sex",
  "measures",
  "goal",
  "level",
  "routine",
  "targets",
] as const;
export type StepId = (typeof STEP_IDS)[number];

/** Medidas ficam como texto: é o que a pessoa digitou, mesmo pela metade. */
const typed = z.string().max(10).optional();

export const answersSchema = z.object({
  step: z.enum(STEP_IDS).nullable(),
  body: bodySchema
    .pick({ sex: true, goal: true, level: true, days: true, sessionMin: true })
    .partial()
    .extend({ age: typed, heightCm: typed, weightKg: typed }),
  terms: z.boolean(),
  username: z.string().nullable(),
  targets: targetsSchema.nullable(),
});
export type Answers = z.infer<typeof answersSchema>;
export const NO_ANSWERS: Answers = {
  step: null,
  body: {},
  terms: false,
  username: null,
  targets: null,
};

export const planDraftSchema = z.object({
  templateId: z.string().refine((id) => id === IMPORTED || id in TEMPLATE),
  days: z.number().int(),
  plan: planSchema,
});
export type PlanDraft = z.infer<typeof planDraftSchema>;

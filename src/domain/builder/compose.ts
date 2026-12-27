// Junta as fichas montadas com as respostas do primeiro acesso num programa completo, validado
// pelo mesmo gerador dos programas de treinador. As regras de prescrição (tempo, deload, alta
// demanda seguida) só avisam: quem montou pode ter escolhido de propósito.
import { DOW_P } from "../format";
import { buildProgram, checkProgram } from "../program/build";
import type { Program } from "../program/schema";
import { GOAL_LABEL, LEVEL_LABEL, type Onboarding } from "../targets";
import { IMPORTED, generateBase, type Plan } from "./generate";
import { TEMPLATE } from "./templates";

export function composeProgram(input: {
  plan: Plan;
  onboarding: Onboarding;
  name: string;
  startDate: string;
  today: string;
}): { program: Program; warnings: string[] } {
  const { plan, onboarding, name, startDate, today } = input;
  const { body, targets } = onboarding;
  const base = generateBase(plan, targets);
  const days = plan.weekPattern
    .map((c, i) => (c ? DOW_P[i] : null))
    .filter(Boolean)
    .map((d) => d!.slice(0, 3).replace(/^./, (x) => x.toUpperCase()));
  const split =
    TEMPLATE[plan.templateId]?.name ??
    (plan.templateId === IMPORTED ? "Ficha importada" : "Treino montado no app");
  const profile = {
    name: "Bloco de 4 semanas",
    subtitle: split,
    startDate,
    athlete: {
      first: name.split(" ")[0] || name,
      full: name,
      goal: GOAL_LABEL[body.goal],
      level: LEVEL_LABEL[body.level],
      equipment: "Academia",
      split,
      days: days.join(", "),
      sessionMin: body.sessionMin,
      startWeight: body.weightKg,
      startWeightDate: today,
      priorities: "",
      accommodations: [],
    },
    prs: [],
  };
  const warnings = checkProgram(base, body.sessionMin).soft;
  const program = buildProgram(base, profile, { faithful: true });
  return { program: { ...program, joinedDate: today }, warnings };
}

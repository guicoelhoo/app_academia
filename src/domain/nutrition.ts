// Totais do dia a partir das refeições marcadas (porte de mealsOf e proteinHit).
import type { Program } from "./program/schema";
import type { MealsDay } from "./types";

export type MacroTotals = { kcal: number; p: number; c: number; g: number; any: boolean };

export function mealsTotals(program: Program, day: MealsDay | undefined): MacroTotals {
  const t: MacroTotals = { kcal: 0, p: 0, c: 0, g: 0, any: false };
  if (!day) return t;
  for (const meal of program.nutrition.meals) {
    const opt = day.planned[meal.id];
    if (opt == null) continue;
    const o = meal.opts[opt];
    if (!o) continue;
    t.kcal += o.kcal;
    t.p += o.p;
    t.c += o.c;
    t.g += o.g;
    t.any = true;
  }
  for (const o of day.extra) {
    t.kcal += o.kcal || 0;
    t.p += o.p || 0;
    t.c += o.c || 0;
    t.g += o.g || 0;
    t.any = true;
  }
  return t;
}

/** Proteína batida: marcada à mão ou até 10 g abaixo da meta pelas refeições. */
export const proteinHit = (program: Program, markedByHand: boolean, day: MealsDay | undefined) =>
  markedByHand || mealsTotals(program, day).p >= program.nutrition.targets.p - 10;

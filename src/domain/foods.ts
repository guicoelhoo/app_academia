// Registro rápido de comida, a partir do que a pessoa já anotou: repetir um dia, repetir a opção de
// uma refeição e os alimentos mais usados. Nada disso é gravado à parte: sai do próprio histórico.
import { addDays } from "./dates";
import { mealsTotals } from "./nutrition";
import type { Program } from "./program/schema";

export type Food = { name: string; kcal: number; p: number; c: number; g: number };
type Log = {
  meals: Record<string, Record<string, number>>;
  extras: Record<string, (Food & { id: string })[]>;
};

/** "Pão de Queijo " e "pao de queijo" são o mesmo alimento. */
export const foodKey = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");

const RECENT = 60;

/**
 * Alimentos já anotados, um por nome, com os valores da última vez. Primeiro os mais usados nos
 * últimos 60 dias; depois, os mais recentes.
 */
export function usedFoods(extras: Log["extras"], today: string): Food[] {
  const since = addDays(today, -RECENT);
  const seen = new Map<string, { food: Food; uses: number; last: string }>();
  for (const date of Object.keys(extras).sort())
    for (const { name, kcal, p, c, g } of extras[date]) {
      const key = foodKey(name);
      const uses = (seen.get(key)?.uses ?? 0) + (date > since ? 1 : 0);
      seen.set(key, { food: { name, kcal, p, c, g }, uses, last: date });
    }
  return [...seen.values()]
    .sort((a, b) => b.uses - a.uses || b.last.localeCompare(a.last))
    .map((x) => x.food);
}

/** Os que combinam com o que foi escrito: primeiro os que começam assim. */
export function searchFoods(foods: Food[], text: string): Food[] {
  const q = foodKey(text);
  if (!q) return foods;
  const hits = foods.filter((f) => foodKey(f.name).includes(q));
  const starts = (f: Food) => (foodKey(f.name).startsWith(q) ? 0 : 1);
  return hits.sort((a, b) => starts(a) - starts(b));
}

/** A opção marcada na última vez que esta refeição foi registrada antes do dia. */
export function lastOption(
  meals: Log["meals"],
  meal: Program["nutrition"]["meals"][number],
  date: string,
): number | null {
  const last = Object.keys(meals)
    .filter((d) => d < date && meal.opts[meals[d][meal.id]])
    .sort()
    .at(-1);
  return last ? meals[last][meal.id] : null;
}

export type DayToRepeat = {
  date: string;
  planned: [slot: string, option: number][];
  extras: Food[];
  kcal: number;
};

/** O dia mais recente com comida anotada, até uma semana antes. */
export function dayToRepeat(program: Program, log: Log, date: string): DayToRepeat | null {
  for (let n = 1; n <= 7; n++) {
    const d = addDays(date, -n);
    // Só o que ainda existe no cardápio de hoje.
    const planned = program.nutrition.meals.flatMap((m): [string, number][] => {
      const opt = log.meals[d]?.[m.id];
      return opt != null && m.opts[opt] ? [[m.id, opt]] : [];
    });
    const extras = (log.extras[d] ?? []).map(({ name, kcal, p, c, g }) => ({
      name,
      kcal,
      p,
      c,
      g,
    }));
    if (!planned.length && !extras.length) continue;
    const { kcal } = mealsTotals(program, {
      planned: Object.fromEntries(planned),
      extra: extras.map(({ name: n, ...x }) => ({ n, ...x })),
    });
    return { date: d, planned, extras, kcal };
  }
  return null;
}

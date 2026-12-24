// Contas de carga na academia: anilhas de cada lado da barra e séries de aproximação.
// As cargas são sempre o peso total (com a barra). Nada aqui é gravado.

import { nf } from "./format";

/** Anilhas comuns, em kg, da maior para a menor. */
export const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25] as const;
export const BARS = [
  { kg: 20, label: "Olímpica" },
  { kg: 15, label: "Feminina" },
  { kg: 10, label: "W ou curta" },
  { kg: 0, label: "Sem barra" },
] as const;

const round = (v: number) => Math.round(v * 100) / 100;

/** Anilhas por lado para chegar ao total, sem passar dele. `total` é o que dá para montar. */
export function platesFor(total: number, bar: number, available: readonly number[] = PLATES) {
  const perSide: number[] = [];
  let left = Math.max(0, (total - bar) / 2);
  for (const p of [...available].sort((a, b) => b - a))
    while (left >= p - 1e-9 && perSide.length < 12) {
      perSide.push(p);
      left -= p;
    }
  return { perSide, total: round(bar + 2 * perSide.reduce((a, b) => a + b, 0)) };
}

/** Séries leves pedidas pela ficha: repetições com a barra vazia e partes da carga do dia. */
export type WarmupPlan = { bar: number | null; steps: [share: number, reps: number][] };

export type WarmupSet = { kg: number; reps: number; label: string };

export const kgText = (v: number) =>
  nf(v, Number.isInteger(v) ? 0 : Number.isInteger(v * 10) ? 1 : 2);

/** Séries leves em uma linha: "Barra vazia × 10, 40 kg × 5, 55 kg × 3". */
export function warmupText(
  work: number | null,
  ico: "barbell" | "dumbbell" | "cable" | "machine" | "body" | "cardio",
  bar: number,
  plan: WarmupPlan | null = null,
): string {
  if (ico === "body" || ico === "cardio") return "Só o movimento, devagar e sem cansar";
  const barbell = ico === "barbell" && bar > 0;
  if (!work) {
    const reps = (barbell ? plan?.bar : null) ?? plan?.steps[0]?.[1] ?? (barbell ? 10 : 8);
    return `${barbell ? "Barra vazia" : "Bem leve"} × ${reps}, depois ache a sua carga`;
  }
  const sets = warmupSets(work, barbell ? bar : null, ico === "dumbbell" ? 1 : 2.5, plan);
  if (!sets.length) return "A carga é leve: comece direto na primeira série";
  const list = sets.map(
    (s) => `${barbell && s.kg === bar ? "Barra vazia" : `${kgText(s.kg)} kg`} × ${s.reps}`,
  );
  return list.join(", ") + (ico === "dumbbell" ? " em cada halter" : "");
}

/**
 * Séries de aproximação até a carga do dia, como nas fichas: com barra, barra vazia × 10, 50% × 5
 * e 70% × 3; nos outros, 50% × 8 e 70% × 5. Arredonda para o que existe na academia e deixa de
 * fora as que não fazem sentido (menores que a barra, repetidas ou iguais à carga do dia).
 * `asked`: o que a ficha escreveu vale no lugar do padrão; o que pesaria menos que a barra sai só com
 * a barra.
 */
export function warmupSets(
  work: number,
  bar: number | null,
  step = 2.5,
  asked: WarmupPlan | null = null,
): WarmupSet[] {
  if (!(work > 0)) return [];
  if (asked) {
    const out: WarmupSet[] = [];
    if (bar && asked.bar && work > bar)
      out.push({ kg: bar, reps: asked.bar, label: "Barra vazia" });
    for (const [share, reps] of asked.steps) {
      const kg = Math.max(round(Math.round((work * share) / step) * step), bar ?? 0);
      if (kg > (out.at(-1)?.kg ?? 0) && kg < work)
        out.push({ kg, reps, label: kg === bar ? "Barra vazia" : `${Math.round(share * 100)}%` });
    }
    return out;
  }
  const plan: [share: number, reps: number][] = bar
    ? [
        [0.5, 5],
        [0.7, 3],
      ]
    : [
        [0.5, 8],
        [0.7, 5],
      ];
  const out: WarmupSet[] = bar && work > bar ? [{ kg: bar, reps: 10, label: "Barra vazia" }] : [];
  // Com barra, o passo é o par de anilhas menor (2 × 1,25).
  for (const [share, reps] of plan) {
    const kg = round(Math.round((work * share) / step) * step);
    const prev = out.at(-1)?.kg ?? bar ?? 0;
    if (kg > prev && kg < work) out.push({ kg, reps, label: `${share * 100}%` });
  }
  return out;
}

// Contas de carga na academia: anilhas de cada lado da barra e séries de aproximação.
// As cargas são sempre o peso total (com a barra). Nada aqui é gravado.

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

export type WarmupSet = { kg: number; reps: number; label: string };

/**
 * Séries de aproximação até a carga do dia, como nas fichas: com barra, barra vazia × 10, 50% × 5
 * e 70% × 3; nos outros, 50% × 8 e 70% × 5. Arredonda para o que existe na academia e deixa de
 * fora as que não fazem sentido (menores que a barra, repetidas ou iguais à carga do dia).
 */
export function warmupSets(work: number, bar: number | null, step = 2.5): WarmupSet[] {
  if (!(work > 0)) return [];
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

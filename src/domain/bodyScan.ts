// Bioimpedância: medições, comparação entre duas e assimetria esquerda × direita.
// Só valores medidos; nada de "peso ideal" ou conselho do app da balança.

export const REGIONS = ["la", "ra", "tr", "ll", "rl"] as const;
export type Region = (typeof REGIONS)[number];
export const REGION_NAME: Record<Region, string> = {
  la: "Braço esquerdo",
  ra: "Braço direito",
  tr: "Tronco",
  ll: "Perna esquerda",
  rl: "Perna direita",
};

export type Segments = {
  fat?: Partial<Record<Region, number>>;
  muscle?: Partial<Record<Region, number>>;
};

export type BodyScan = {
  date: string;
  weight: number;
  fat?: number | null;
  fatPct?: number | null;
  muscle?: number | null;
  fatFree?: number | null;
  water?: number | null;
  protein?: number | null;
  mineral?: number | null;
  visceral?: number | null;
  subcut?: number | null;
  bmr?: number | null;
  bmi?: number | null;
  segments?: Segments | null;
};

export type ScanMetric = Exclude<keyof BodyScan, "date" | "segments">;

/** Ordem, rótulo e unidade de cada valor (a mesma do relatório do Unique Health). */
export const METRICS: { key: ScanMetric; label: string; unit: string; digits: number }[] = [
  { key: "weight", label: "Peso", unit: "kg", digits: 1 },
  { key: "fat", label: "Gordura", unit: "kg", digits: 1 },
  { key: "fatPct", label: "Gordura", unit: "%", digits: 1 },
  { key: "muscle", label: "Massa muscular esquelética", unit: "kg", digits: 1 },
  { key: "fatFree", label: "Massa livre de gordura", unit: "kg", digits: 1 },
  { key: "water", label: "Água corporal", unit: "kg", digits: 1 },
  { key: "protein", label: "Proteína", unit: "kg", digits: 1 },
  { key: "mineral", label: "Minerais", unit: "kg", digits: 1 },
  { key: "visceral", label: "Gordura visceral", unit: "", digits: 0 },
  { key: "subcut", label: "Gordura subcutânea", unit: "kg", digits: 1 },
  { key: "bmr", label: "Metabolismo basal", unit: "kcal", digits: 0 },
  { key: "bmi", label: "IMC", unit: "", digits: 1 },
];

export const sortScans = (scans: BodyScan[]) =>
  [...scans].sort((a, b) => a.date.localeCompare(b.date));

/** Diferença de cada valor entre duas medições (b − a); null quando falta em uma delas. */
export function scanDelta(a: BodyScan, b: BodyScan): Partial<Record<ScanMetric, number>> {
  const out: Partial<Record<ScanMetric, number>> = {};
  for (const { key } of METRICS) {
    const x = a[key],
      y = b[key];
    if (x != null && y != null) out[key] = round(y - x, 2);
  }
  return out;
}

export type Asymmetry = {
  pair: "braços" | "pernas";
  left: number;
  right: number;
  /** Lado com mais massa, ou null se iguais. */
  bigger: "esquerda" | "direita" | null;
  /** Diferença em % do lado maior. */
  pct: number;
};

/** Diferença esquerda × direita de braços e pernas num tipo de tecido (gordura ou músculo). */
export function asymmetry(seg: Partial<Record<Region, number>> | undefined): Asymmetry[] {
  if (!seg) return [];
  const out: Asymmetry[] = [];
  for (const [pair, l, r] of [
    ["braços", "la", "ra"],
    ["pernas", "ll", "rl"],
  ] as const) {
    const left = seg[l],
      right = seg[r];
    if (left == null || right == null || (!left && !right)) continue;
    const max = Math.max(left, right);
    out.push({
      pair,
      left,
      right,
      bigger: left === right ? null : left > right ? "esquerda" : "direita",
      pct: round((Math.abs(left - right) / max) * 100, 1),
    });
  }
  return out;
}

/** Dias desde a última medição (para o lembrete mensal); null se nunca mediu. */
export function daysSinceLast(scans: BodyScan[], today: string): number | null {
  if (!scans.length) return null;
  const last = sortScans(scans).at(-1)!.date;
  return Math.round((Date.parse(today) - Date.parse(last)) / 86_400_000);
}

const round = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;

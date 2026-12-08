// Leitura do relatório "Human body composition analysis report" do Unique Health (balança
// LEFU CF636_G) a partir do texto do OCR. O layout é sempre o mesmo, então o app lê cada bloco
// recortado da imagem (ver src/lib/ocr/uniqueHealth.ts) e aqui transforma texto em números.
//
// O OCR erra principalmente o ponto decimal ("43.5" vira "435"). Por isso cada valor vem de duas
// leituras (o bloco com rótulo e a célula só com dígitos), passa por faixa plausível e casas
// decimais do relatório, e no fim as contas do próprio relatório conferem tudo. O que não fecha
// fica marcado para a pessoa revisar; nada é salvo sem ela confirmar.
import { REGIONS, type BodyScan, type Region, type ScanMetric } from "./bodyScan";

/** Regiões da imagem, em pixels do relatório de referência (1206 × 1675). */
export const REPORT_SIZE = { w: 1206, h: 1675 };
export type Box = [x0: number, y0: number, x1: number, y1: number];

/** Blocos lidos com o rótulo (texto corrido). */
export const BLOCKS = {
  header: [165, 165, 445, 212],
  composition: [35, 290, 455, 415],
  weight: [470, 320, 585, 370],
  physical: [35, 485, 590, 705],
  muscle: [35, 780, 590, 930],
  fat: [35, 995, 590, 1180],
  // Regiões: só as colunas de texto, sem a figura do meio (ela embaralha a leitura do tronco).
  segFatL: [600, 862, 835, 1060],
  segFatR: [990, 862, 1160, 1060],
  segMuscleL: [600, 1122, 835, 1320],
  segMuscleR: [990, 1122, 1160, 1320],
} satisfies Record<string, Box>;
export type BlockName = keyof typeof BLOCKS;

/** Células só com o número (lidas aceitando apenas dígitos e ponto). */
export const CELLS = {
  weight: [478, 334, 575, 362],
  water: [188, 295, 262, 318],
  fat: [188, 328, 262, 351],
  protein: [188, 361, 262, 384],
  mineral: [188, 394, 262, 417],
  bmi: [530, 490, 594, 518],
  bmr: [530, 565, 594, 595],
  muscle: [530, 825, 594, 852],
  fatPct: [530, 1000, 594, 1028],
  subcut: [530, 1036, 594, 1064],
  visceral: [530, 1110, 594, 1138],
  fatFree: [530, 1146, 594, 1174],
} satisfies Partial<Record<ScanMetric, Box>>;
export type CellName = keyof typeof CELLS;

type Spec = { lo: number; hi: number; dec: 0 | 1 | 2 };
/** Faixa plausível e casas decimais como o relatório imprime. */
const SPEC: Record<Exclude<ScanMetric, "weight"> | "weight", Spec> = {
  weight: { lo: 30, hi: 250, dec: 2 },
  water: { lo: 10, hi: 120, dec: 1 },
  fat: { lo: 1, hi: 150, dec: 1 },
  protein: { lo: 2, hi: 40, dec: 1 },
  mineral: { lo: 1, hi: 12, dec: 1 },
  bmi: { lo: 10, hi: 70, dec: 1 },
  bmr: { lo: 600, hi: 5000, dec: 0 },
  muscle: { lo: 10, hi: 90, dec: 1 },
  fatPct: { lo: 2, hi: 70, dec: 1 },
  subcut: { lo: 1, hi: 120, dec: 1 },
  visceral: { lo: 1, hi: 40, dec: 0 },
  fatFree: { lo: 20, hi: 200, dec: 1 },
};
const SEG_SPEC: Record<"fat" | "muscle", Record<Region, Spec>> = {
  fat: {
    la: { lo: 0.1, hi: 15, dec: 1 },
    ra: { lo: 0.1, hi: 15, dec: 1 },
    tr: { lo: 0.5, hi: 80, dec: 1 },
    ll: { lo: 0.1, hi: 30, dec: 1 },
    rl: { lo: 0.1, hi: 30, dec: 1 },
  },
  muscle: {
    la: { lo: 0.5, hi: 15, dec: 1 },
    ra: { lo: 0.5, hi: 15, dec: 1 },
    tr: { lo: 5, hi: 70, dec: 1 },
    ll: { lo: 2, hi: 30, dec: 1 },
    rl: { lo: 2, hi: 30, dec: 1 },
  },
};

/** Letras que o OCR troca por dígitos dentro de números ("10.lkg", "1O.2"). */
function fixDigits(s: string) {
  return s.replace(/(?<=[\d.])[lI|](?=[\d.]|kg|%|\b)/g, "1").replace(/(?<=\d)[oO](?=[\d.])/g, "0");
}

/**
 * Valores possíveis para um número lido. Com ponto, o próprio; sem ponto, o OCR pode ter comido
 * o decimal, então também n/10 e n/100. Fica o que cabe na faixa, preferindo as casas do relatório.
 */
export function candidates(raw: string | undefined, spec: Spec): number[] {
  if (!raw) return [];
  const s = fixDigits(raw)
    .replace(",", ".")
    .replace(/[^\d.]/g, "")
    .replace(/^\.+|\.+$/g, "");
  if (!s || (s.match(/\./g) ?? []).length > 1) return [];
  const inRange = (v: number) => v >= spec.lo && v <= spec.hi;
  if (s.includes(".")) {
    const v = Number(s);
    return inRange(v) ? [v] : [];
  }
  const n = Number(s);
  const opts = [n, n / 10, n / 100].map((v) => Math.round(v * 100) / 100).filter(inRange);
  // Número impresso com casa decimal e lido sem ponto: a forma dividida vem primeiro.
  const decs = (v: number) => (String(v).split(".")[1] ?? "").length;
  return opts.sort((a, b) => Math.abs(decs(a) - spec.dec) - Math.abs(decs(b) - spec.dec));
}

const NUM = /\d+(?:[.,]\d+)?/g;
const lines = (t: string | undefined) =>
  (t ?? "")
    .split(/\r?\n/)
    .map((l) => fixDigits(l))
    .filter((l) => l.trim());

/** Primeira linha cujo rótulo casa (e não casa com nenhum rótulo mais longo parecido). */
function lineOf(text: string | undefined, label: RegExp, not?: RegExp) {
  return lines(text).find((l) => label.test(l) && !(not && not.test(l)));
}

/** Linhas com faixa antes do valor (barras): o valor é o último número da linha. */
function lastNumber(text: string | undefined, label: RegExp, not?: RegExp) {
  const l = lineOf(text, label, not);
  const m = l?.replace(/\([^)]*\)/g, " ").match(NUM);
  return m ? m[m.length - 1] : undefined;
}

/** Tabela de composição: o valor vem logo depois do rótulo; a faixa entre parênteses depois. */
function firstAfterLabel(text: string | undefined, label: RegExp) {
  const l = lineOf(text, label);
  if (!l) return undefined;
  const after = l
    .slice(l.search(label))
    .replace(label, " ")
    .replace(/\([^)]*\)/g, " ");
  return after.replace(/standard.*$/i, "").match(NUM)?.[0];
}

export type ReadResult = {
  date: string | null;
  scan: Partial<BodyScan>;
  /** Campos para a pessoa conferir: métricas ("water") ou regiões ("fat.la"). */
  review: string[];
};

export function parseReport(
  blocks: Partial<Record<BlockName, string>>,
  /** Uma ou mais leituras de cada célula (ampliações diferentes). */
  cells: Partial<Record<CellName, string | string[]>>,
  today: string,
): ReadResult {
  const review = new Set<string>();
  const scan: Partial<BodyScan> = {};

  // Data do cabeçalho (DD/MM/AAAA). O histórico no rodapé usa MM.DD.AA: não é usado.
  let date: string | null = null;
  const dm = (blocks.header ?? "").match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (dm) {
    const iso = `${dm[3]}-${dm[2]}-${dm[1]}`;
    const ok = !Number.isNaN(Date.parse(iso)) && Number(dm[2]) <= 12 && iso <= today;
    date = ok ? iso : null;
  }
  if (!date) review.add("date");

  // Fonte 1: o bloco, pelo rótulo. Rótulos parecidos são excluídos (Fat Mass × Subcutaneous Fat
  // Mass, Muscle Mass × Skeletal Muscle Mass, Fat Ratio × Subcutaneous Fat Ratio).
  const fromBlock: Partial<Record<CellName, string>> = {
    weight: fixDigits(blocks.weight ?? "").match(/(\d{2,3}[.,]\d{1,2})\s*kg/i)?.[1],
    water: firstAfterLabel(blocks.composition, /Total\s*Body\s*Water\S*/i),
    fat: firstAfterLabel(blocks.composition, /Fat\s*Mass\S*/i),
    protein: firstAfterLabel(blocks.composition, /Protein\s*Mass\S*/i),
    mineral: firstAfterLabel(blocks.composition, /Minerals?\S*/i),
    bmi: lastNumber(blocks.physical, /\bBMI\b/i),
    bmr: lastNumber(blocks.physical, /\bBMR\b|Basal/i),
    muscle: lastNumber(blocks.muscle, /Skeletal\s*Muscle\s*Mass/i, /Ratio/i),
    fatPct: lastNumber(blocks.fat, /^\W*F\w+\s*Ratio/i, /Subcutaneous/i),
    subcut: lastNumber(blocks.fat, /Subcutaneous\s*Fat\s*Mass/i),
    visceral: lastNumber(blocks.fat, /Visceral/i),
    fatFree: lastNumber(blocks.fat, /F\w+\W*free/i),
  };

  // Fonte 2: a célula só com dígitos, lida em ampliações diferentes. Cada leitura vota no seu
  // primeiro candidato; vale o valor que aparece em pelo menos duas leituras. Sem acordo, fica o
  // mais votado (ou o único) e o campo é marcado para revisar.
  for (const k of Object.keys(CELLS) as CellName[]) {
    const reads = [...[cells[k] ?? []].flat(), fromBlock[k]];
    const votes = new Map<number, number>();
    for (const r of reads) {
      const c = candidates(r, SPEC[k])[0];
      if (c != null) votes.set(c, (votes.get(c) ?? 0) + 1);
    }
    const best = [...votes].sort((a, b) => b[1] - a[1])[0];
    if (!best) {
      review.add(k);
      continue;
    }
    scan[k] = best[0];
    if (best[1] < 2 || [...votes.values()].filter((n) => n === best[1]).length > 1) review.add(k);
  }

  // Regiões: "Left Arm Fat Mass1.3kg", "Right Leg Muscle Mass10.1kg", "Trunk Fat Mass11.1kg".
  const SIDE: Record<Region, RegExp> = {
    la: /Left\s*Arm/i,
    ra: /Right\s*Arm/i,
    tr: /Trunk/i,
    ll: /Left\s*Leg/i,
    rl: /Right\s*Leg/i,
  };
  const segments: NonNullable<BodyScan["segments"]> = {};
  for (const tissue of ["fat", "muscle"] as const) {
    const text = fixDigits(
      tissue === "fat"
        ? `${blocks.segFatL ?? ""}
${blocks.segFatR ?? ""}`
        : `${blocks.segMuscleL ?? ""}
${blocks.segMuscleR ?? ""}`,
    );
    const vals: Partial<Record<Region, number>> = {};
    for (const r of REGIONS) {
      const re = new RegExp(
        `${SIDE[r].source}\\s*${tissue === "fat" ? "Fat" : "Muscle"}\\s*Mass\\s*(\\d+(?:[.,]\\d+)?)\\s*kg`,
        "i",
      );
      const v = candidates(text.match(re)?.[1], SEG_SPEC[tissue][r])[0];
      if (v == null) review.add(`${tissue}.${r}`);
      else vals[r] = v;
    }
    if (Object.keys(vals).length) segments[tissue] = vals;
  }
  if (Object.keys(segments).length) scan.segments = segments;

  // Água + proteína + minerais + gordura = peso. Se só uma delas faltou, o OCR costuma ter juntado
  // dois "1" ("11.8" lido "1.8"): tenta pôr um "1" de volta e fica com o que mais se aproxima da
  // conta. Continua marcado para conferir.
  const parts = ["water", "protein", "mineral", "fat"] as const;
  const missing = parts.filter((k) => scan[k] == null);
  if (scan.weight != null && missing.length === 1) {
    const k = missing[0];
    const rest = parts.filter((p) => p !== k).reduce((a, p) => a + (scan[p] as number), 0);
    const target = scan.weight - rest;
    let best: number | null = null;
    for (const r of [...[cells[k] ?? []].flat(), fromBlock[k]]) {
      const d = (r ?? "").replace(/[^\d.]/g, "");
      for (let i = 0; i <= d.length; i++)
        for (const v of candidates(d.slice(0, i) + "1" + d.slice(i), SPEC[k]))
          if (
            Math.abs(v - target) <= 0.6 &&
            (best == null || Math.abs(v - target) < Math.abs(best - target))
          )
            best = v;
    }
    if (best != null) scan[k] = best;
  }

  // Contas do próprio relatório. Se não fecham, os campos envolvidos ficam para conferir.
  const { weight: w, water, protein, mineral, fat, fatPct, fatFree } = scan;
  const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;
  if (w != null && water != null && protein != null && mineral != null && fat != null) {
    if (!near(water + protein + mineral + fat, w, 1.2))
      for (const k of ["water", "protein", "mineral", "fat"]) review.add(k);
  }
  if (w != null && fat != null && fatPct != null && !near((fat / w) * 100, fatPct, 0.8))
    review.add("fatPct").add("fat");
  if (w != null && fat != null) {
    if (fatFree == null) scan.fatFree = Math.round((w - fat) * 10) / 10;
    else if (!near(w - fat, fatFree, 0.8)) review.add("fatFree");
  }
  // (As regiões não somam o total no relatório; por isso não entram nas contas.)

  return { date, scan, review: [...review] };
}

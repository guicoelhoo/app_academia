// Abas da planilha "Exportar meus dados". Só organiza; quem busca no banco é a tela, e quem gera o
// arquivo é src/lib/xlsx.ts.
import type { Cell, Sheet } from "@/lib/xlsx";
import { METRICS, REGIONS, REGION_NAME, sortScans, type BodyScan } from "./bodyScan";
import { parseNumber } from "./format";
import { mealsTotals } from "./nutrition";
import { exerciseList, setKeys, setReps, weekOf } from "./program/calendar";
import type { Program } from "./program/schema";
import { isTimed, typedReps } from "./reps";
import { loadKey, repsFor, substituteOf } from "./substitutes";
import { durationMin } from "./timing";
import { doneList, progressOf, sessionVolume } from "./training";
import type { MealsDay, PrRecord, Sessions } from "./types";

export type ExportInput = {
  /** Blocos, do mais antigo para o atual. */
  blocks: { program: Program; start: string; sessions: Sessions }[];
  /** Programa atual: cardápio e nomes dos recordes. */
  program: Program;
  weights: Record<string, number>;
  scans: BodyScan[];
  prs: Record<string, PrRecord | undefined>;
  /** Refeições por dia, já juntando planejadas e avulsas. */
  meals: Record<string, MealsDay>;
  daily: Record<
    string,
    {
      slept_well?: boolean | null;
      water_cups?: number | null;
      soreness?: number | null;
      steps?: number | null;
    }
  >;
  checkins: { week: number; date: string; worked: string; off: string; adjust: string }[];
  wins: { date: string; text: string }[];
};

const FEEL = { easy: "Fácil", right: "Na medida", brutal: "Brutal" } as const;
const day = (date: string): Cell => ({ date });
const yes = (v: unknown) => (v ? "sim" : "");

export function exportSheets(x: ExportInput): Sheet[] {
  const workouts: Cell[][] = [];
  const sets: Cell[][] = [];
  for (const { program, start, sessions } of x.blocks)
    for (const { i, d, code, s } of doneList(program, sessions)) {
      const name = program.templates[code].name;
      const pr = progressOf(program, sessions, i);
      workouts.push([
        day(d),
        name,
        day(start),
        weekOf(i) + 1,
        pr.setsDone,
        pr.setsTotal,
        sessionVolume(program, sessions, i) || null,
        durationMin(s),
        s.feel ? FEEL[s.feel] : "",
        yes(s.pain),
        s.notes,
      ]);
      for (const e of exerciseList(program, code, weekOf(i))) {
        const sub = substituteOf(s, e.id);
        setKeys(e).forEach((k, n) => {
          const kg = parseNumber(s.weights[loadKey(s, e.id, k)]);
          if (!s.checked[k] && !kg) return;
          sets.push([
            day(d),
            name,
            sub?.name ?? e.name,
            e.g,
            k.includes("-x") ? "extra" : n + 1,
            e.p.r.includes("/") ? String(setReps(e.p, k)) : sub ? repsFor(e.p.r, sub) : e.p.r,
            isTimed(e.p) ? null : typedReps(s, e.id, k),
            e.p.rpe,
            e.cardio ? null : kg,
            s.checked[k] ? "sim" : "não",
          ]);
        });
      }
    }

  const days = [...new Set([...Object.keys(x.meals), ...Object.keys(x.daily)])].sort();
  const diary = days.flatMap((d) => {
    const m = mealsTotals(x.program, x.meals[d]);
    const l = x.daily[d] ?? {};
    const row: Cell[] = [
      ...(m.any ? [m.kcal, m.p, m.c, m.g] : [null, null, null, null]),
      l.water_cups,
      l.steps,
      yes(l.slept_well),
      l.soreness,
    ];
    return row.some((v) => v != null && v !== "") ? [[day(d), ...row]] : [];
  });

  const all: Sheet[] = [
    {
      name: "Treinos",
      head: [
        "Data",
        "Treino",
        "Início do bloco",
        "Semana",
        "Séries feitas",
        "Séries previstas",
        "Volume (kg)",
        "Duração (min)",
        "Como foi",
        "Dor",
        "Notas",
      ],
      rows: workouts,
      widths: [12, 18, 16, 9, 14, 16, 13, 15, 12, 7, 50],
    },
    {
      name: "Cargas",
      head: [
        "Data",
        "Treino",
        "Exercício",
        "Músculo",
        "Série",
        "Repetições previstas",
        "Repetições anotadas",
        "RPE",
        "Carga (kg)",
        "Feita",
      ],
      rows: sets,
      widths: [12, 18, 44, 13, 8, 21, 20, 7, 12, 8],
    },
    {
      name: "Peso",
      head: ["Data", "Peso (kg)"],
      rows: Object.entries(x.weights)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([d, kg]) => [day(d), kg]),
    },
    {
      name: "Bioimpedância",
      head: [
        "Data",
        ...METRICS.map((m) => (m.unit ? `${m.label} (${m.unit})` : m.label)),
        ...REGIONS.map((r) => `Músculo: ${REGION_NAME[r]} (kg)`),
        ...REGIONS.map((r) => `Gordura: ${REGION_NAME[r]} (kg)`),
      ],
      rows: sortScans(x.scans).map((s) => [
        day(s.date),
        ...METRICS.map((m) => s[m.key]),
        ...REGIONS.map((r) => s.segments?.muscle?.[r]),
        ...REGIONS.map((r) => s.segments?.fat?.[r]),
      ]),
    },
    {
      name: "Recordes",
      head: ["Exercício", "Carga (kg)", "Repetições", "Data", "Nota"],
      rows: Object.entries(x.prs).flatMap(([k, p]) =>
        p ? [[x.program.prs.find((r) => r.key === k)?.name ?? k, p.w, p.r, day(p.d), p.note]] : [],
      ),
      widths: [30, 12, 12, 12, 40],
    },
    {
      name: "Diário",
      head: [
        "Data",
        "Calorias",
        "Proteína (g)",
        "Carboidrato (g)",
        "Gordura (g)",
        "Copos de água",
        "Passos",
        "Dormiu bem",
        "Dor muscular (1 a 10)",
      ],
      rows: diary,
    },
    {
      name: "Check-ins",
      head: ["Data", "Semana", "O que funcionou", "O que pareceu errado", "O que ajustar"],
      rows: [...x.checkins]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((c) => [day(c.date), c.week + 1, c.worked, c.off, c.adjust]),
      widths: [12, 9, 50, 50, 50],
    },
    {
      name: "Vitórias",
      head: ["Data", "Vitória"],
      rows: x.wins.map((w) => [day(w.date), w.text]),
      widths: [12, 70],
    },
  ];
  // Abas vazias ficam de fora; sem nada registrado, sobra a de treinos só com o cabeçalho.
  const full = all.filter((s) => s.rows.length);
  return full.length ? full : [all[0]];
}

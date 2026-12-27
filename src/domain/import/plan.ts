// Da ficha lida (parse.ts) para o treino do app: junta o que foi reconhecido com o que a pessoa
// corrigiu na tela, avisa o que passa dos limites e distribui as fichas na semana.
import { z } from "zod";
import {
  IMPORTED,
  MAX_CUSTOM,
  MAX_EXERCISES,
  MAX_SESSIONS,
  MAX_SETS,
  type Plan,
  type PlanExercise,
  type PlanSession,
} from "../builder/generate";
import { LIB } from "../builder/library";
import { MUSCLE_GROUPS, type MuscleGroup, type WorkoutCode } from "../program/schema";
import { guessEquip } from "./match";
import { MAX_TEXT, type ReadExercise, type ReadPlan } from "./parse";

const choiceSchema = z.object({
  /** Exercício da biblioteca escolhido no lugar do reconhecido. */
  key: z
    .string()
    .refine((k) => Object.hasOwn(LIB, k))
    .optional(),
  /** Fica com o nome da ficha, neste grupo. */
  own: z.enum(MUSCLE_GROUPS).optional(),
  off: z.boolean().optional(),
});
/** O texto colado e as correções, guardados no aparelho até salvar. A chave é "ficha.exercício". */
export const importDraftSchema = z.object({
  text: z.string().max(MAX_TEXT),
  reading: z.boolean(),
  rows: z.record(z.string(), choiceSchema),
  sheets: z.record(
    z.string(),
    z.object({ name: z.string().max(30).optional(), off: z.boolean().optional() }),
  ),
});
export type ImportDraft = z.infer<typeof importDraftSchema>;
export const NO_IMPORT: ImportDraft = { text: "", reading: false, rows: {}, sheets: {} };

export type RowStatus = "sure" | "guess" | "own" | "missing";
export type ImportRow = {
  id: string;
  read: ReadExercise;
  /** null: falta dizer o grupo ou escolher na biblioteca. */
  exercise: PlanExercise | null;
  status: RowStatus;
  /** O que mudou em relação à ficha. */
  changes: string[];
};
export type ImportSheet = {
  id: string;
  name: string;
  title: string;
  days: number[];
  rows: ImportRow[];
};
export type ImportReview = { sheets: ImportSheet[]; problems: string[]; toCheck: number };

function toExercise(r: ReadExercise, of: { key: string } | { own: MuscleGroup }) {
  const changes: string[] = [];
  const cardio = "key" in of ? !!LIB[of.key].cardio : of.own === "Cardio";
  let sets = r.sets ?? 3;
  let reps = r.reps ?? "10";
  if (cardio) {
    // Cardio é contado em minutos, numa vez só; os tiros ficam escritos ("5 × 1 min").
    const minutes = /^[\d–]+ min$/.test(reps) ? reps.replace(" min", "") : null;
    reps = r.reps == null ? "15" : sets > 1 ? `${sets} × ${reps}` : (minutes ?? reps);
    if (r.reps == null) changes.push("Sem tempo na ficha: entrou com 15 min.");
    sets = 1;
  } else {
    if (r.sets == null && r.reps == null)
      changes.push("Sem séries nem repetições na ficha: entrou com 3 × 10.");
    else if (r.sets == null) changes.push("Sem séries na ficha: entrou com 3.");
    else if (r.reps == null) changes.push("Sem repetições na ficha: entrou com 10.");
    if (sets > MAX_SETS) {
      changes.push(`A ficha pede ${sets} séries; o app aceita até ${MAX_SETS}.`);
      sets = MAX_SETS;
    }
    sets = Math.max(1, sets);
  }
  const note = [r.kg ? `Carga da ficha: ${String(r.kg).replace(".", ",")} kg` : "", r.note]
    .filter(Boolean)
    .join(". ")
    .slice(0, 160)
    .trim();
  const exercise: PlanExercise = {
    ...("key" in of
      ? { key: of.key }
      : {
          custom: {
            name: r.name,
            g: of.own,
            equip: guessEquip(r.name, of.own),
            ...(/unilat|por lado/i.test(`${r.name} ${reps}`) ? { uni: true } : {}),
          },
        }),
    sets,
    reps: reps.slice(0, 30),
    ...(r.rest && !cardio ? { rest: r.rest } : {}),
    ...(note ? { note } : {}),
  };
  return { exercise, changes };
}

export function reviewImport(read: ReadPlan, draft: ImportDraft): ImportReview {
  const problems: string[] = [];
  const sheets = read.sheets
    .map((s, si): ImportSheet => {
      const rows = s.exercises.flatMap((r, ri): ImportRow[] => {
        const id = `${si}.${ri}`;
        const c = draft.rows[id] ?? {};
        if (c.off) return [];
        const base = { id, read: r };
        if (c.key) return [{ ...base, status: "sure", ...toExercise(r, { key: c.key }) }];
        if (c.own) return [{ ...base, status: "own", ...toExercise(r, { own: c.own }) }];
        if (r.match)
          return [{ ...base, status: r.match.sure ? "sure" : "guess", ...toExercise(r, r.match) }];
        if (r.group) return [{ ...base, status: "own", ...toExercise(r, { own: r.group }) }];
        return [{ ...base, status: "missing", exercise: null, changes: [] }];
      });
      const name = draft.sheets[si]?.name;
      return { id: String(si), name: name ?? s.name, title: name ?? s.title, days: s.days, rows };
    })
    .filter((s) => !draft.sheets[s.id]?.off && s.rows.length);

  const rows = sheets.flatMap((s) => s.rows);
  if (sheets.length > MAX_SESSIONS)
    problems.push(
      `O app aceita até ${MAX_SESSIONS} fichas diferentes e a sua tem ${sheets.length}. Tire ${sheets.length - MAX_SESSIONS}.`,
    );
  for (const s of sheets) {
    if (!s.name.trim()) problems.push("Uma ficha está sem nome.");
    if (s.rows.length > MAX_EXERCISES)
      problems.push(
        `${s.name} tem ${s.rows.length} exercícios e o app aceita até ${MAX_EXERCISES}. Tire ${s.rows.length - MAX_EXERCISES}.`,
      );
  }
  const missing = rows.filter((r) => r.status === "missing").length;
  if (missing)
    problems.push(
      missing === 1
        ? "Falta dizer qual é 1 exercício."
        : `Falta dizer quais são ${missing} exercícios.`,
    );
  if (rows.filter((r) => r.exercise?.custom).length > MAX_CUSTOM)
    problems.push(`O app aceita até ${MAX_CUSTOM} exercícios fora da biblioteca.`);
  return { sheets, problems, toCheck: rows.filter((r) => r.status === "guess").length };
}

/** Dias da semana para n treinos, com folga entre eles quando dá (0 = segunda). */
const SPREAD: Record<number, number[]> = {
  1: [0],
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 4, 5],
  6: [0, 1, 2, 3, 4, 5],
  7: [0, 1, 2, 3, 4, 5, 6],
};

/**
 * Semana sugerida. Com dias escritos na ficha, valem eles; senão, as fichas se repetem em ordem
 * (ABC em 5 dias = A B C A B) nos dias por semana que a pessoa treina.
 */
export function weekFor(sheets: { code: WorkoutCode; days: number[] }[], days: number) {
  const week: Plan["weekPattern"] = [null, null, null, null, null, null, null];
  for (const s of sheets) for (const d of s.days) week[d] ??= s.code;
  const left = sheets.filter((s) => !week.includes(s.code));
  if (left.length === sheets.length) {
    const n = Math.min(7, Math.max(days, sheets.length));
    SPREAD[n].forEach((d, i) => (week[d] = sheets[i % sheets.length].code));
    return week;
  }
  // Só parte das fichas diz o dia: as outras ocupam os dias livres.
  for (const s of left) {
    const free = week.findIndex((c) => !c);
    if (free >= 0) week[free] = s.code;
  }
  return week;
}

const LOWER = new Set<MuscleGroup>(["Quadríceps", "Posterior", "Glúteo", "Panturrilha"]);
const groupOf = (e: PlanExercise) => (e.key ? LIB[e.key].g : e.custom!.g);

/** Só chame sem `problems`: aí todo exercício está definido. */
export function planFromImport(review: ImportReview, days: number): Plan {
  // Nunca "EX": ele é bônus e sumiria quando a semana atrasa.
  const codes: Record<"upper" | "lower", WorkoutCode[]> = {
    upper: ["UA", "UB", "UC"],
    lower: ["LA", "LB", "LC"],
  };
  const sessions = review.sheets.map((s): PlanSession => {
    const exercises = s.rows.flatMap((r) => (r.exercise ? [r.exercise] : []));
    const strength = exercises.filter((e) => groupOf(e) !== "Cardio");
    const lower = strength.filter((e) => LOWER.has(groupOf(e))).length;
    const kind = lower * 2 > strength.length ? "lower" : "upper";
    const code = (codes[kind].shift() ?? codes[kind === "lower" ? "upper" : "lower"].shift())!;
    return {
      code,
      name: s.name.trim(),
      title: s.title.trim(),
      kind,
      cns: kind === "lower" ? "alto" : "médio",
      exercises,
    };
  });
  const weekPattern = weekFor(
    sessions.map((s, i) => ({ code: s.code, days: review.sheets[i].days })),
    days,
  );
  return { templateId: IMPORTED, weekPattern, sessions };
}

/** Sem as fichas que não ficaram em nenhum dia. */
export const onlyScheduled = (plan: Plan): Plan => ({
  ...plan,
  sessions: plan.sessions.filter((s) => plan.weekPattern.includes(s.code)),
});

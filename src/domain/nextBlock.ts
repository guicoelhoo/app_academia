// Próximo bloco: o mesmo treino (com ou sem exercícios trocados) ou um treino novo, com a carga
// inicial de cada exercício tirada do bloco que terminou. O bloco antigo fica guardado.
import { LIB } from "./builder/library";
import { addDays, programDow } from "./dates";
import { parseNumber } from "./format";
import { exerciseList, firstReps, repsNumber, setKeys, weekOf, codeAt } from "./program/calendar";
import type { Exercise, Program, WeekPrescription, WorkoutCode } from "./program/schema";
import { totalsOf } from "./recap";
import { topSets } from "./reps";
import { repsFor, substituteOf } from "./substitutes";
import { GOALS, onboardingSchema, type Onboarding } from "./targets";
import type { Sessions } from "./types";

const norm = (s: string) =>
  s.split(" (")[0].normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/**
 * A mesma força em outra prescrição: de 6 reps a RPE 8 para 8 reps a RPE 7, por exemplo. Usa a
 * fórmula de Epley com as repetições que sobraram (10 − RPE). Nunca passa da carga já feita: é
 * ponto de partida de bloco, não teste. Múltiplo de 0,5 kg, para baixo.
 */
export function convertLoad(w: number, from: WeekPrescription, to: WeekPrescription) {
  const timed = (p: WeekPrescription) => !repsNumber(p) || /\d\s*(s|min)\b/.test(p.r);
  if (timed(from) || timed(to)) return w;
  // Numa pirâmide, a carga veio da série mais pesada e a de partida serve para a primeira.
  const strength = (reps: number, p: WeekPrescription) => 1 + (reps + 10 - p.rpe) / 30;
  const v = (w * strength(repsNumber(from), from)) / strength(firstReps(to), to);
  return Math.floor(Math.min(v, w) * 2 + 1e-9) / 2;
}

/** Última carga forte (fora da semana leve) de cada exercício, pelo nome, e em que prescrição. */
function strongest(program: Program, sessions: Sessions) {
  const out = new Map<string, { w: number; p: WeekPrescription }>();
  const put = (name: string, v: number[], p: WeekPrescription) => {
    const k = norm(name);
    if (v.length && !out.has(k)) out.set(k, { w: Math.max(...v), p });
  };
  const nums = (xs: (string | undefined)[]) =>
    xs.map((x) => parseNumber(x)).filter((x): x is number => x != null && x > 0);
  for (let i = 20; i >= 0; i--) {
    const c = codeAt(program, i);
    const s = sessions[i];
    if (!c || !s?.doneOn) continue;
    for (const e of exerciseList(program, c, weekOf(i))) {
      // Com repetições anotadas, a conversão parte das que foram feitas.
      const reps = topSets(s, e)?.reps;
      const p = reps != null ? { ...e.p, r: String(Math.max(1, Math.floor(reps))) } : e.p;
      const sub = substituteOf(s, e.id);
      put(e.name, nums(setKeys(e).map((k) => s.weights[k])), sub ? e.p : p);
      // Feito com um substituto: a carga é dele, não do original.
      for (const [k, v] of Object.entries(s.weights)) {
        const m = k.match(/^@(.+)#(.+)-x?\d+$/);
        if (m && m[2] === e.id && LIB[m[1]])
          put(LIB[m[1]].name, nums([v]), sub?.key === m[1] ? p : e.p);
      }
    }
  }
  return out;
}

/** Carga de partida de cada exercício do bloco novo, por id. Sem histórico, fica de fora. */
export function startLoads(prev: Program, sessions: Sessions, next: Program) {
  const past = strongest(prev, sessions);
  const before = new Map<string, number>(); // ponto de partida do bloco anterior, se nem foi feito
  for (const t of Object.values(prev.templates))
    for (const e of [...t.main, ...t.acc]) {
      const w = prev.startLoads?.[e.id];
      if (w) before.set(norm(e.name), w);
    }
  const out: Record<string, number> = {};
  for (const t of Object.values(next.templates))
    for (const e of [...t.main, ...t.acc]) {
      if (e.cardio) continue;
      const hit = past.get(norm(e.name));
      const w = hit ? convertLoad(hit.w, hit.p, e.w[0]) : before.get(norm(e.name));
      if (w) out[e.id] = w;
    }
  return out;
}

function replace(e: Exercise, key: string | undefined): Exercise {
  const sub = key ? LIB[key] : undefined;
  if (!sub) return e;
  return {
    id: e.id,
    name: sub.name,
    rest: e.rest,
    g: sub.g,
    ico: sub.ico,
    ...(sub.pr ? { pr: sub.pr.key } : {}),
    ...(sub.uni ? { uni: true } : {}),
    ...(e.cardio ? { cardio: true } : {}),
    w: e.w.map(({ s, r, rpe }) => ({ s, r: repsFor(r, sub), rpe })),
  };
}

/** Troca exercícios do programa ({ id: chave da biblioteca }), com a mesma prescrição. */
export function withExercises(program: Program, swaps: Record<string, string>): Program {
  const prs = [...program.prs];
  for (const key of Object.values(swaps)) {
    const pr = LIB[key]?.pr;
    if (pr && !prs.some((p) => p.key === pr.key)) prs.push({ ...pr, w: null });
  }
  const templates = Object.fromEntries(
    Object.entries(program.templates).map(([c, t]) => [
      c,
      {
        ...t,
        main: t.main.map((e) => replace(e, swaps[e.id])),
        acc: t.acc.map((e) => replace(e, swaps[e.id])),
      },
    ]),
  ) as Record<WorkoutCode, Program["templates"][WorkoutCode]>;
  return { ...program, templates, prs };
}

/** Programa do próximo bloco, pronto para gravar. `next` já vem com as fichas escolhidas. */
export function nextProgram(opts: {
  prev: Program;
  sessions: Sessions;
  next: Program;
  startDate: string;
  weight: { kg: number; date: string } | null;
}): Program {
  const { prev, sessions, next, startDate, weight } = opts;
  const { startLoads: _old, ...rest } = next;
  void _old;
  return {
    ...rest,
    startDate,
    athlete: {
      ...rest.athlete,
      ...(weight ? { startWeight: weight.kg, startWeightDate: weight.date } : {}),
    },
    startLoads: startLoads(prev, sessions, next),
    history: totalsOf(prev, sessions),
  };
}

/** Segundas em que o próximo bloco pode começar: hoje, se for segunda, e as seguintes. */
export function startOptions(today: string): string[] {
  const first = addDays(today, (7 - programDow(today)) % 7);
  return [0, 7, 14].map((d) => addDays(first, d));
}

/**
 * Respostas do primeiro acesso para o montador. Quem entrou com programa de treinador não
 * respondeu: dias, duração e metas vêm do programa atual. Servem só para sugerir o modelo; a
 * nutrição e os dados do atleta continuam os do programa.
 */
export function onboardingFor(saved: unknown, program: Program): Onboarding {
  const ok = onboardingSchema.safeParse(saved);
  if (ok.success) return ok.data;
  return {
    body: {
      sex: "x",
      age: 30,
      heightCm: 170,
      weightKg: program.athlete.startWeight,
      goal: GOALS[2],
      level: "intermediate",
      days: program.weekPattern.filter(Boolean).length,
      sessionMin: program.athlete.sessionMin,
    },
    targets: {
      ...program.nutrition.targets,
      water: program.nutrition.water,
      steps: program.nutrition.stepsGoal,
    },
  };
}

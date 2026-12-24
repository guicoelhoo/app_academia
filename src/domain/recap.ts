// Resumo de um treino, retrospectiva do bloco e conquistas. Tudo sai dos registros: nada disso é
// gravado, então desfazer um treino desfaz também o que ele rendeu.
import { parseNumber } from "./format";
import {
  BLOCK_DAYS,
  codeAt,
  exerciseIndex,
  exerciseList,
  groupsOf,
  setKeys,
  weekOf,
} from "./program/calendar";
import type { MuscleGroup, Program } from "./program/schema";
import { durationMin } from "./timing";
import { doneList, previousVolume, progressOf, sessionVolume, weekMainProgress } from "./training";
import type { PrRecord, Sessions } from "./types";

type Prs = Record<string, PrRecord | undefined>;

// ---------- treino ----------
export type WorkoutRecap = {
  name: string;
  date: string;
  week: number;
  volume: number;
  /** Diferença para o último treino igual; null sem comparação. */
  volumeDiff: number | null;
  sets: { done: number; total: number };
  /** Só quando parece real: quem marca a 1ª série de manhã e treina à noite não treinou 10 h. */
  minutes: number | null;
  groups: MuscleGroup[];
  records: { name: string; w: number }[];
};

export function workoutRecap(
  program: Program,
  sessions: Sessions,
  prs: Prs,
  i: number,
): WorkoutRecap | null {
  const c = codeAt(program, i),
    s = sessions[i];
  if (!c || !s?.doneOn) return null;
  const pr = progressOf(program, sessions, i);
  const volume = sessionVolume(program, sessions, i);
  const before = previousVolume(program, sessions, i);
  const min = durationMin(s);
  const own = new Set(exerciseList(program, c, weekOf(i)).map((e) => e.pr));
  return {
    name: program.templates[c].name,
    date: s.doneOn,
    week: weekOf(i),
    volume,
    volumeDiff: volume && before ? volume - before : null,
    sets: { done: pr.setsDone, total: pr.setsTotal },
    minutes: min != null && min >= 5 ? min : null,
    groups: groupsOf(program, c),
    records: program.prs
      .filter((p) => own.has(p.key) && prs[p.key]?.d === s.doneOn)
      .map((p) => ({ name: p.name, w: prs[p.key]!.w })),
  };
}

// ---------- bloco ----------
export type BlockRecap = {
  from: string;
  to: string;
  count: number;
  /** Principais feitos e previstos. */
  mains: { done: number; total: number };
  volume: number;
  /** Maior carga do primeiro e do melhor dia de cada principal, do que mais cresceu ao que menos. */
  loads: { name: string; first: number; best: number }[];
  groups: MuscleGroup[];
  /** Grupo com mais séries feitas. */
  top: { group: MuscleGroup; sets: number } | null;
};

export function blockRecap(program: Program, sessions: Sessions): BlockRecap | null {
  const done = doneList(program, sessions);
  if (!done.length) return null;
  const loads = new Map<string, { name: string; first: number; best: number }>();
  const sets = new Map<MuscleGroup, number>();
  const ex = exerciseIndex(program);
  for (const { i, code, s } of done)
    for (const e of exerciseList(program, code, weekOf(i))) {
      if (e.cardio) continue;
      const n = setKeys(e).filter((k) => s.checked[k]).length;
      if (n) sets.set(ex[e.id].g, (sets.get(ex[e.id].g) ?? 0) + n);
      if (!e.main) continue;
      const v = setKeys(e)
        .map((k) => parseNumber(s.weights[k]))
        .filter((x): x is number => !!x);
      if (!v.length) continue;
      const w = Math.max(...v),
        cur = loads.get(e.id);
      if (cur) cur.best = Math.max(cur.best, w);
      else loads.set(e.id, { name: e.name.split(" (")[0], first: w, best: w });
    }
  const weeks = [0, 1, 2, 3].map((w) => weekMainProgress(program, sessions, w));
  const gain = (l: { first: number; best: number }) => l.best / l.first;
  const top = [...sets].sort((a, b) => b[1] - a[1])[0];
  return {
    from: done[0].d,
    to: done[done.length - 1].d,
    count: done.length,
    mains: {
      done: weeks.reduce((a, w) => a + w.done, 0),
      total: weeks.reduce((a, w) => a + w.total, 0),
    },
    volume: done.reduce((a, x) => a + sessionVolume(program, sessions, x.i), 0),
    loads: [...loads.values()].sort((a, b) => gain(b) - gain(a)),
    groups: [...sets.keys()],
    top: top ? { group: top[0], sets: top[1] } : null,
  };
}

// ---------- conquistas ----------
/** O que a pessoa já somou: blocos anteriores (gravado no programa novo) + o atual. */
export type Totals = { workouts: number; volume: number; weeks: number; blocks: number };

export function totalsOf(program: Program, sessions: Sessions): Totals {
  const past = program.history ?? { workouts: 0, volume: 0, weeks: 0, blocks: 0 };
  const done = doneList(program, sessions);
  const full = [0, 1, 2, 3].filter((w) => {
    const p = weekMainProgress(program, sessions, w);
    return p.total > 0 && p.done === p.total;
  }).length;
  return {
    workouts: past.workouts + done.length,
    volume: past.volume + done.reduce((a, x) => a + sessionVolume(program, sessions, x.i), 0),
    weeks: past.weeks + full,
    blocks: past.blocks + (full === BLOCK_DAYS / 7 ? 1 : 0),
  };
}

export type Achievement = {
  id: string;
  title: string;
  /** O que falta fazer para ganhar, ou o que foi feito. */
  text: string;
  have: number;
  goal: number;
  earned: boolean;
};

const t = (kg: number) => kg / 1000;
const LIST: {
  kind: keyof Totals | "records";
  goals: number[];
  title: (n: number) => string;
  text: (n: number) => string;
}[] = [
  {
    kind: "workouts",
    goals: [1, 10, 25, 50, 100, 200],
    title: (n) => (n === 1 ? "Primeiro treino" : `${n} treinos`),
    text: (n) => (n === 1 ? "Concluir um treino" : `Concluir ${n} treinos`),
  },
  {
    kind: "weeks",
    goals: [1, 4, 12],
    title: (n) => (n === 1 ? "Semana completa" : `${n} semanas completas`),
    text: () => "Fazer todos os treinos principais da semana",
  },
  {
    kind: "blocks",
    goals: [1, 3, 6],
    title: (n) => (n === 1 ? "Bloco completo" : `${n} blocos completos`),
    text: () => "Fazer todos os treinos principais das 4 semanas",
  },
  {
    kind: "records",
    goals: [1, 3],
    title: (n) => (n === 1 ? "Primeiro recorde" : `Recorde em ${n} exercícios`),
    text: () => "Levantar mais do que antes num exercício de recorde",
  },
  {
    kind: "volume",
    goals: [10_000, 50_000, 100_000, 250_000],
    title: (n) => `${t(n)} toneladas`,
    text: () => "Somar o peso levantado em todas as séries",
  },
];

export function achievements(program: Program, sessions: Sessions, prs: Prs): Achievement[] {
  const have = {
    ...totalsOf(program, sessions),
    records: Object.values(prs).filter(Boolean).length,
  };
  return LIST.flatMap((a) =>
    a.goals.map((goal) => ({
      id: `${a.kind}-${goal}`,
      title: a.title(goal),
      text: a.text(goal),
      have: Math.min(have[a.kind], goal),
      goal,
      earned: have[a.kind] >= goal,
    })),
  );
}

/** Conquistas que este treino destravou: as que não existiriam sem ele. */
export function earnedBy(program: Program, sessions: Sessions, prs: Prs, i: number): Achievement[] {
  const day = sessions[i]?.doneOn;
  if (!day) return [];
  const before = new Set(
    achievements(
      program,
      { ...sessions, [i]: { ...sessions[i]!, doneOn: null } },
      Object.fromEntries(Object.entries(prs).filter(([, p]) => p && p.d !== day)),
    )
      .filter((a) => a.earned)
      .map((a) => a.id),
  );
  return achievements(program, sessions, prs).filter((a) => a.earned && !before.has(a.id));
}

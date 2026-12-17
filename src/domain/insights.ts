// Evolução: força estimada, séries por músculo na semana do bloco e recuperação muscular.
// São estimativas a partir do que foi registrado (carga, repetições e RPE pedidos), para ver
// tendência e planejar o dia. Não são medição nem orientação médica.
import { parseNumber } from "./format";
import { codeAt, exerciseList, repsNumber, setKeys, weekOf } from "./program/calendar";
import type { MuscleGroup, Program, WeekPrescription } from "./program/schema";
import { doneList } from "./training";
import type { Sessions } from "./types";

// ---------- força estimada (1RM) ----------
/**
 * Carga máxima estimada para 1 repetição: Epley com as repetições que sobraram (10 − RPE).
 * Acima de 12 repetições a fórmula erra muito; nesse caso não estima.
 */
export function estimatedMax(w: number, p: WeekPrescription): number | null {
  const reps = repsNumber(p);
  if (!(w > 0) || !reps || reps > 12 || /\d\s*(s|min)\b/.test(p.r)) return null;
  const toFailure = reps + (10 - p.rpe);
  return toFailure <= 1 ? w : w * (1 + toFailure / 30);
}

export type Strength = {
  id: string;
  name: string;
  /** Exercício que conta recorde. */
  tracked: boolean;
  points: { date: string; max: number; w: number; r: string }[];
  /** Estimativa mais recente e a variação desde a primeira, em fração. */
  now: number;
  change: number | null;
};

/**
 * Força estimada dos exercícios principais ao longo do bloco. A semana leve fica de fora: a carga
 * é baixa de propósito e pareceria perda de força.
 */
export function strength(program: Program, sessions: Sessions): Strength[] {
  const out = new Map<string, Strength>();
  for (const { i, code, d, s } of doneList(program, sessions)) {
    if (weekOf(i) === 3) continue;
    for (const e of exerciseList(program, code, weekOf(i))) {
      if (!e.main || e.cardio) continue;
      const w = Math.max(0, ...setKeys(e).map((k) => parseNumber(s.weights[k]) ?? 0));
      const max = estimatedMax(w, e.p);
      if (max == null) continue;
      const x = out.get(e.id) ?? {
        id: e.id,
        name: e.name.split(" (")[0],
        tracked: !!e.pr,
        points: [],
        now: 0,
        change: null,
      };
      x.points.push({ date: d, max, w, r: e.p.r });
      out.set(e.id, x);
    }
  }
  for (const x of out.values()) {
    const first = x.points[0].max;
    x.now = x.points[x.points.length - 1].max;
    x.change = x.points.length > 1 ? x.now / first - 1 : null;
  }
  // Os exercícios de recorde primeiro: são os que a pessoa acompanha.
  return [...out.values()].sort(
    (a, b) => Number(b.tracked) - Number(a.tracked) || b.points.length - a.points.length,
  );
}

// ---------- séries por músculo ----------
export type MuscleSets = { group: MuscleGroup; done: number; planned: number };

/**
 * Séries feitas e previstas de cada músculo numa semana do bloco. A meta é a da própria ficha, e
 * não um número geral: ela já conta com a progressão e com a semana leve. O Extra só entra na meta
 * se foi feito, porque é bônus.
 */
export function muscleSets(program: Program, sessions: Sessions, week: number): MuscleSets[] {
  const out = new Map<MuscleGroup, MuscleSets>();
  for (let i = week * 7; i < week * 7 + 7; i++) {
    const c = codeAt(program, i);
    const s = sessions[i];
    if (!c || (c === "EX" && !s?.doneOn)) continue;
    for (const e of exerciseList(program, c, week)) {
      if (e.cardio) continue;
      const keys = setKeys(e);
      const x = out.get(e.g) ?? { group: e.g, done: 0, planned: 0 };
      x.planned += keys.length;
      x.done += keys.filter((k) => s?.checked[k]).length;
      out.set(e.g, x);
    }
  }
  return [...out.values()].sort((a, b) => b.planned - a.planned);
}

// ---------- recuperação ----------
export type Recovery = {
  group: MuscleGroup;
  /** 0 = acabou de treinar, 1 = recuperado. */
  ready: number;
  hoursLeft: number;
};

/** Horas de descanso que um músculo costuma pedir, pelo número de séries. */
const restHours = (sets: number) => (sets <= 4 ? 36 : sets <= 8 ? 48 : 72);

/**
 * Quanto falta para cada músculo treinado se recuperar. Regra simples: mais séries pedem mais
 * horas; a semana leve pede menos e um treino "Brutal", mais. Só traz os que ainda descansam.
 */
export function recovery(program: Program, sessions: Sessions, now: number): Recovery[] {
  const out = new Map<MuscleGroup, Recovery>();
  for (const { i, code, d, s } of doneList(program, sessions)) {
    // Sem horário registrado, conta do fim da tarde do dia do treino.
    const end = s.finishedAt ?? new Date(`${d}T18:00:00`).getTime();
    const passed = (now - end) / 3_600_000;
    if (passed > 120) continue;
    const sets = new Map<MuscleGroup, number>();
    for (const e of exerciseList(program, code, weekOf(i))) {
      const n = e.cardio ? 0 : setKeys(e).filter((k) => s.checked[k]).length;
      if (n) sets.set(e.g, (sets.get(e.g) ?? 0) + n);
    }
    for (const [group, n] of sets) {
      const need = restHours(n) * (weekOf(i) === 3 ? 0.6 : 1) * (s.feel === "brutal" ? 1.25 : 1);
      const hoursLeft = need - Math.max(0, passed);
      if (hoursLeft <= 0) continue;
      const cur = out.get(group);
      if (!cur || cur.hoursLeft < hoursLeft)
        out.set(group, { group, hoursLeft, ready: 1 - hoursLeft / need });
    }
  }
  return [...out.values()].sort((a, b) => b.hoursLeft - a.hoursLeft);
}

/** "~10 h" ou "~2 dias". */
export function restLabel(hours: number) {
  if (hours < 24) return `~${Math.max(1, Math.round(hours))} h`;
  const days = Math.round(hours / 24);
  return days === 1 ? "~1 dia" : `~${days} dias`;
}

// Regras do treino: progresso, cargas sugeridas, volume e recordes. Porte de progressOf, lastWeight,
// trend, sessVolume, prevVolume, doneList, durMin, prBest e autoPR do legado. Que treino cai em que
// dia, trocas e ofensiva ficam em schedule.ts.
import { parseNumber } from "./format";
import {
  codeAt,
  exerciseList,
  sessionKeys,
  setKeys,
  weekOf,
  type PlannedExercise,
} from "./program/calendar";
import type { Program, WorkoutCode } from "./program/schema";
import { repsDone, repsFactor, topSets, typedReps } from "./reps";
import { lastSubstituteWeight, loadKey, substituteOf } from "./substitutes";
import type { Feel, PrRecord, SessionLog, Sessions } from "./types";

const isChecked = (s: Sessions[number], k: string) => !!s?.checked?.[k];

// ---------- progresso da sessão ----------
export function progressOf(program: Program, sessions: Sessions, i: number) {
  const k = sessionKeys(program, i),
    s = sessions[i];
  const all = [...k.warm, ...k.sets, ...k.cool];
  const setsLeft = k.sets.filter((x) => !isChecked(s, x));
  return {
    done: all.filter((x) => isChecked(s, x)).length,
    total: all.length,
    setsDone: k.sets.length - setsLeft.length,
    setsTotal: k.sets.length,
    setsLeft,
  };
}

export const durationMin = (s: Sessions[number]) =>
  s?.startedAt && s?.finishedAt ? Math.round((s.finishedAt - s.startedAt) / 60000) : null;

/** Treinos concluídos, em ordem de data. */
export function doneList(program: Program, sessions: Sessions) {
  return Object.entries(sessions)
    .map(([k, s]) => ({ i: Number(k), s }))
    .filter((x) => codeAt(program, x.i) && x.s?.doneOn)
    .map((x) => ({ i: x.i, d: x.s!.doneOn!, code: codeAt(program, x.i)!, s: x.s! }))
    .sort((a, b) => a.d.localeCompare(b.d) || a.i - b.i);
}

// ---------- autorregulação ----------
/** Maior carga registrada no exercício na sessão mais recente antes do dia `before`. */
export function lastWeight(sessions: Sessions, exId: string, before: number): number | null {
  for (let i = before - 1; i >= 0; i--) {
    const wt = sessions[i]?.weights;
    if (!wt) continue;
    const v = Object.entries(wt)
      .filter(([k]) => k.startsWith(exId + "-"))
      .map(([, x]) => parseNumber(x))
      .filter((x): x is number => x != null && x > 0);
    if (v.length) return Math.max(...v);
  }
  return null;
}

export type Trend = "down" | "up" | null;

/** 3 treinos concluídos seguidos com Brutal → "down" (−10%); com Fácil → "up" (+5%). */
export function trend(program: Program, sessions: Sessions, before: number): Trend {
  const f = Object.entries(sessions)
    .map(([k, s]) => ({ i: Number(k), s }))
    .filter((x) => x.i < before && codeAt(program, x.i) && x.s?.doneOn && x.s?.feel)
    .sort((a, b) => a.i - b.i)
    .slice(-3)
    .map((x) => x.s!.feel as Feel);
  if (f.length < 3) return null;
  if (f.every((x) => x === "brutal")) return "down";
  if (f.every((x) => x === "easy")) return "up";
  return null;
}

export const trendFactor = (t: Trend) => (t === "down" ? 0.9 : t === "up" ? 1.05 : 1);

/** Carga sugerida (múltiplo de 0,5 kg) a partir da última carga e da tendência. */
export const suggestedWeight = (last: number | null, t: Trend) =>
  last ? Math.round(last * trendFactor(t) * 2) / 2 : null;

/** Última vez em que o exercício (ou o substituto de hoje) foi feito, com as repetições anotadas. */
function lastReps(
  program: Program,
  sessions: Sessions,
  s: SessionLog,
  e: PlannedExercise,
  before: number,
) {
  const sub = substituteOf(s, e.id);
  const days = Object.keys(sessions).map(Number);
  // Mesma ordem em que lastWeight e lastSubstituteWeight procuram a carga.
  const order = sub
    ? days
        .filter((i) => i !== before && sessions[i]?.doneOn)
        .sort((a, b) => sessions[b]!.doneOn!.localeCompare(sessions[a]!.doneOn!))
    : days.filter((i) => i < before).sort((a, b) => b - a);
  for (const i of order) {
    const c = codeAt(program, i);
    const past = sessions[i];
    if (!c || !past) continue;
    for (const x of exerciseList(program, c, weekOf(i))) {
      if (sub ? substituteOf(past, x.id)?.key !== sub.key : x.id !== e.id) continue;
      // Naquele dia foi feito outro exercício no lugar deste: as cargas não são dele.
      if (!sub && substituteOf(past, x.id)) continue;
      const top = topSets(past, x);
      if (top) return { ...top, p: x.p };
    }
  }
  return null;
}

/**
 * Carga da última vez e a sugerida para hoje. Duas coisas mexem na sugestão: como a pessoa achou os
 * últimos treinos e as repetições que conseguiu. Se qualquer uma pede menos carga, ela não sobe, e
 * as duas juntas não somam.
 */
export function loadHint(
  program: Program,
  sessions: Sessions,
  s: SessionLog,
  e: PlannedExercise,
  i: number,
  t: Trend,
) {
  const sub = substituteOf(s, e.id);
  const last = sub ? lastSubstituteWeight(sessions, sub.key, i) : lastWeight(sessions, e.id, i);
  // Primeira vez no bloco: parte do que foi levantado no bloco anterior.
  const from = !sub && last == null ? (program.startLoads?.[e.id] ?? null) : null;
  const past = last == null ? null : lastReps(program, sessions, s, e, i);
  const same = past && past.w === last ? past : null;
  const a = trendFactor(t);
  const b = same ? repsFactor(same.p, same.reps) : 1;
  const factor = Math.min(a, b) < 1 ? Math.min(a, b) : Math.max(a, b);
  const base = last ?? from;
  return {
    last,
    from,
    reps: same?.reps ?? null,
    suggested: base ? Math.round(base * factor * 2) / 2 : null,
  };
}

// ---------- volume ----------
export function sessionVolume(program: Program, sessions: Sessions, i: number, onlyEx?: string) {
  const s = sessions[i],
    c = codeAt(program, i);
  if (!s || !c) return 0;
  let v = 0;
  for (const e of exerciseList(program, c, weekOf(i))) {
    if (e.cardio || (onlyEx && (e.id !== onlyEx || substituteOf(s, e.id)))) continue;
    for (const k of setKeys(e)) {
      const w = parseNumber(s.weights?.[loadKey(s, e.id, k)]);
      if (s.checked?.[k] && w) v += w * repsDone(s, e, k);
    }
  }
  return Math.round(v);
}

/** Volume da última sessão concluída da mesma ficha (0 se não houver). */
export function previousVolume(program: Program, sessions: Sessions, i: number) {
  const c = codeAt(program, i);
  for (let j = i - 1; j >= 0; j--)
    if (codeAt(program, j) === c && sessions[j]?.doneOn) {
      const v = sessionVolume(program, sessions, j);
      if (v) return v;
    }
  return 0;
}

// ---------- semana ----------
/** Treinos principais feitos na semana `w` (para o anel "x/4"). */
export function weekMainProgress(program: Program, sessions: Sessions, w: number) {
  const mains = [...Array(7)]
    .map((_, d) => w * 7 + d)
    .filter((x) => {
      const c = codeAt(program, x);
      return c && c !== "EX";
    });
  return { done: mains.filter((x) => sessions[x]?.doneOn).length, total: mains.length };
}

// ---------- recordes ----------
export function bestPr(program: Program, prs: Record<string, PrRecord | undefined>, key: string) {
  const own = prs[key];
  if (own) return own;
  const start = program.prs.find((p) => p.key === key);
  return start?.w ? { w: start.w, r: start.r ?? null, d: start.d ?? "", note: start.note } : null;
}

/**
 * Recorde automático: carga digitada maior que o recorde do exercício (só exercícios com `pr`).
 * Retorna o novo registro ou null.
 */
export function prUpdateFor(
  program: Program,
  prs: Record<string, PrRecord | undefined>,
  code: WorkoutCode,
  exId: string,
  value: unknown,
  today: string,
  todayIdx: number,
): { key: string; record: PrRecord } | null {
  const t = program.templates[code];
  const e = [...t.main, ...t.acc].find((x) => x.id === exId);
  if (!e?.pr) return null;
  const w = parseNumber(value);
  if (!w || w <= 0) return null;
  const best = bestPr(program, prs, e.pr);
  if (best && best.w >= w) return null;
  const wk = Math.max(0, Math.min(3, weekOf(todayIdx)));
  return { key: e.pr, record: { w, r: parseInt(e.w[wk].r, 10) || null, d: today } };
}

/**
 * Acerta as repetições de um recorde batido hoje: ele nasce ao digitar a carga, antes de a pessoa
 * anotar quantas fez. Vale a melhor série com aquela carga. Devolve o registro corrigido ou null.
 */
export function prRepsFor(
  prs: Record<string, PrRecord | undefined>,
  s: SessionLog,
  e: PlannedExercise,
  today: string,
): { key: string; record: PrRecord } | null {
  const own = e.pr ? prs[e.pr] : undefined;
  if (!e.pr || !own || own.d !== today || substituteOf(s, e.id)) return null;
  const sets = setKeys(e).filter((k) => parseNumber(s.weights[k]) === own.w);
  if (!sets.some((k) => typedReps(s, e.id, k) != null)) return null;
  const did = sets.filter((k) => s.checked[k] || typedReps(s, e.id, k) != null);
  const r = Math.max(...did.map((k) => repsDone(s, e, k)));
  return r > 0 && r !== own.r ? { key: e.pr, record: { ...own, r } } : null;
}

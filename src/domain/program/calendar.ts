// Leitura do programa: que treino cai em cada dia do bloco e quais séries ele tem.
// Porte de start/idxOf/dateOf/codeAt/weekOf/exList/setKeys/keysOf/repsN/groupsOf/restSec.
import { addDays, diffDays } from "../dates";
import type { Exercise, Program, WeekPrescription, WorkoutCode } from "./schema";

export const BLOCK_DAYS = 28;

/** Dia do bloco (0..27) da data; negativo antes do início, ≥ 28 depois do fim. */
export const dayIndex = (startDate: string, iso: string) => diffDays(startDate, iso);
export const dateOfIndex = (startDate: string, i: number) => addDays(startDate, i);
export const weekOf = (i: number) => Math.floor(i / 7);

/** Código do treino no dia do bloco, ou null (descanso / fora do bloco). */
export const codeAt = (program: Program, i: number): WorkoutCode | null =>
  i >= 0 && i < BLOCK_DAYS ? program.weekPattern[i % 7] : null;

export type PlannedExercise = Exercise & { main: boolean; p: WeekPrescription; code: WorkoutCode };

export function exerciseList(program: Program, code: WorkoutCode, wk: number): PlannedExercise[] {
  const t = program.templates[code];
  return [
    ...t.main.map((e) => ({ ...e, main: true })),
    ...t.acc.map((e) => ({ ...e, main: false })),
  ].map((e) => ({ ...e, p: e.w[wk], code }));
}

/** Chaves das séries: '<id>-1'.. e as extras da esquerda '<id>-x1'.. */
export function setKeys(e: { id: string; p: WeekPrescription }): string[] {
  const k: string[] = [];
  for (let n = 1; n <= e.p.s; n++) k.push(`${e.id}-${n}`);
  for (let n = 1; n <= (e.p.xl ?? 0); n++) k.push(`${e.id}-x${n}`);
  return k;
}

export function sessionKeys(program: Program, i: number) {
  const code = codeAt(program, i);
  if (!code) return { warm: [], sets: [], cool: [] };
  const t = program.templates[code];
  return {
    warm: t.warmup.map((_, n) => `w${n}`),
    sets: exerciseList(program, code, weekOf(i)).flatMap(setKeys),
    cool: t.cooldown.map((_, n) => `c${n}`),
  };
}

/** Pirâmide ("12/10/8/6"): as repetições de cada série; null no resto. */
const pyramid = (r: string) => (/^\d+(\/\d+)+/.test(r) ? r.match(/\d+/g)!.map(Number) : null);

/**
 * Repetições como número para os cálculos ("10–12 por perna" → 10). Na pirâmide, as da série mais
 * pesada, que é a de menos repetições: é a ela que a maior carga do dia se refere.
 */
export const repsNumber = (p: WeekPrescription) => {
  const xs = pyramid(p.r);
  return xs ? Math.min(...xs) : parseInt(p.r, 10) || 0;
};

/** Repetições pedidas na série desta chave ("<id>-3"); passando da pirâmide, valem as últimas. */
export const setReps = (p: WeekPrescription, key: string) => {
  const xs = pyramid(p.r);
  const n = Number(key.match(/(\d+)$/)?.[1] ?? 1);
  return xs ? xs[Math.min(n, xs.length) - 1] : repsNumber(p);
};

/** Repetições da primeira série, para achar uma carga que dê para todas. */
export const firstReps = (p: WeekPrescription) => setReps(p, "-1");

export const groupsOf = (program: Program, code: WorkoutCode) => {
  const t = program.templates[code];
  return [...new Set([...t.main, ...t.acc].map((e) => e.g).filter((g) => g !== "Cardio"))];
};

/** Descanso para o cronômetro: em faixas ("2–3 min") usa a média. */
export function restSeconds(rest: string): number {
  const n = (rest.match(/[0-9]+/g) ?? []).map(Number);
  if (!n.length) return 0;
  const v = n.reduce((a, b) => a + b, 0) / n.length;
  return Math.round(/min/.test(rest) ? v * 60 : v);
}

/** Todos os exercícios do programa por id. */
export function exerciseIndex(program: Program): Record<string, Exercise & { code: WorkoutCode }> {
  const out: Record<string, Exercise & { code: WorkoutCode }> = {};
  for (const [code, t] of Object.entries(program.templates) as [
    WorkoutCode,
    Program["templates"][WorkoutCode],
  ][])
    for (const e of [...t.main, ...t.acc]) out[e.id] = { ...e, code };
  return out;
}

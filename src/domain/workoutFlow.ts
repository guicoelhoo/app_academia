// Ordem da tela do treino: só um item aberto por vez (aquecimento, um exercício ou desaquecimento)
// e qual abre depois.
import { spareRange } from "./firstWorkout";
import { parseNumber } from "./format";
import { setKeys, type PlannedExercise } from "./program/calendar";
import type { WeekPrescription } from "./program/schema";
import { isTimed } from "./reps";
import { loadKey, substituteOf } from "./substitutes";
import type { SessionLog } from "./types";

/** "warm", "cool" ou o id do exercício. */
export type FlowItem = string;

export const exerciseDone = (s: SessionLog, e: PlannedExercise) =>
  setKeys(e).every((k) => s.checked[k]);

/**
 * O que abrir depois de `current` (null = ao entrar no treino): o próximo exercício por fazer e, no
 * fim da lista, os que ficaram para trás. Sem nenhum, o desaquecimento, se ainda falta algo dele.
 * O aquecimento nunca é reaberto sozinho.
 */
export function nextItem(
  s: SessionLog,
  exs: PlannedExercise[],
  cooldown: number,
  current: FlowItem | null,
): FlowItem | null {
  const at = exs.findIndex((e) => e.id === current);
  const order = [...exs.slice(at + 1), ...exs.slice(0, at + 1)];
  const next = order.find((e) => e.id !== current && !exerciseDone(s, e));
  if (next) return next.id;
  const coolLeft = [...Array(cooldown).keys()].some((n) => !s.checked[`c${n}`]);
  return coolLeft && current !== "cool" ? "cool" : null;
}

/** A série pede peso? Peso do corpo, cardio e exercício por tempo não. */
export const wantsLoad = (s: SessionLog, e: PlannedExercise) =>
  !e.cardio && !isTimed(e.p) && (substituteOf(s, e.id) ?? e).ico !== "body";

/**
 * Marcou a última série: dá para passar ao próximo? Só com o peso dela anotado, porque muita gente
 * marca primeiro e digita depois, e o campo sumiria debaixo do dedo.
 */
export const canAdvance = (s: SessionLog, e: PlannedExercise, key: string) =>
  exerciseDone(s, e) && (!wantsLoad(s, e) || !!parseNumber(s.weights[loadKey(s, e.id, key)]));

/** Maior carga anotada hoje nas séries feitas, para a linha do exercício fechado. */
export function topLoad(s: SessionLog, e: PlannedExercise): number | null {
  const v = setKeys(e)
    .filter((k) => s.checked[k])
    .map((k) => parseNumber(s.weights[loadKey(s, e.id, k)]) ?? 0);
  const top = Math.max(0, ...v);
  return top > 0 ? top : null;
}

/** "10–12 por perna" → número grande "10–12" e "por perna" menor; o tempo ("40 s") e a pirâmide ficam juntos. */
export function splitReps(r: string): { big: string; rest: string } {
  const m = /^(\d+(?:(?:\/\d+)+|\s*[–-]\s*\d+)?(?:\s*(?:s|min)\b)?)\s*(.*)$/.exec(r.trim());
  if (!m) return { big: r, rest: "" };
  return { big: m[1], rest: m[2].replace(/^\((.*)\)$/, "$1") };
}

/** Linhas da escala de RPE, da mais pesada à mais leve; RPE quebrado (7,5) marca as duas vizinhas. */
export function effortScale(
  rpe: number,
): { rpe: number; label: string; spare: number; on: boolean }[] {
  const lo = Math.floor(rpe),
    hi = Math.ceil(rpe);
  const last = Math.min(6, Math.max(1, lo));
  return [...Array(10 - last + 1).keys()].map((spare) => ({
    rpe: 10 - spare,
    spare,
    label:
      spare === 0
        ? "Não sairia mais nenhuma"
        : spare === 1
          ? "Sairia mais 1"
          : `Sairiam mais ${spare}`,
    on: 10 - spare >= lo && 10 - spare <= hi,
  }));
}

/** Resumo do esforço para leitor de tela: "RPE 7,5, sobrando 2 ou 3". */
export const effortLabel = (p: WeekPrescription, rpe: string) =>
  isTimed(p) ? `RPE ${rpe}` : `RPE ${rpe}, sobrando ${spareRange(p)}`;

// Primeiro treino guiado: o esforço pedido em palavras e a conta para achar a primeira carga.
import { parseNumber } from "./format";
import {
  codeAt,
  exerciseList,
  repsNumber,
  setKeys,
  weekOf,
  type PlannedExercise,
} from "./program/calendar";
import type { Program, WeekPrescription } from "./program/schema";
import { isTimed } from "./reps";
import { loadKey, substituteOf } from "./substitutes";
import { doneList, loadHint } from "./training";
import type { SessionLog, Sessions } from "./types";

/**
 * A pessoa ainda não concluiu nenhum treino no app. As sessões são por programa: num bloco novo
 * elas também estão vazias, mas `nextProgram` sempre grava `startLoads` (mesmo vazio).
 */
export const isFirstWorkout = (program: Program, sessions: Sessions) =>
  program.startLoads === undefined && doneList(program, sessions).length === 0;

/** Repetições que devem sobrar: "3" ou, em RPE quebrado, "2 ou 3". */
export function spareRange(p: WeekPrescription): string {
  const lo = Math.max(0, Math.floor(10 - p.rpe)),
    hi = Math.max(0, Math.ceil(10 - p.rpe));
  return lo === hi ? String(lo) : `${lo} ou ${hi}`;
}

/**
 * O RPE da série em palavras: quantas repetições ainda sairiam. Por tempo (prancha), fala em
 * postura. Não serve para cardio, que já diz "em ritmo de conversa".
 */
export function effortText(p: WeekPrescription): string {
  if (isTimed(p)) {
    if (p.rpe <= 6.5) return "Pare com folga, sem perder a postura";
    if (p.rpe <= 8) return "Puxado, mas sem perder a postura";
    return "Quase no seu limite, sem perder a postura";
  }
  const lo = Math.floor(10 - p.rpe),
    hi = Math.ceil(10 - p.rpe);
  if (hi <= 0) return "Vá até não sair mais nenhuma repetição";
  if (lo === 0) return "Pare quando ainda sairia no máximo 1 repetição";
  if (hi === 1) return "Pare quando ainda sairia 1 repetição";
  return `Pare quando ainda sairiam ${spareRange(p)} repetições`;
}

/** Quantas repetições ainda sairiam depois do teste. "10" vale 10 ou mais; null = não completou. */
export const SPARE = [
  { id: "fail", label: "Não completei", reps: null },
  { id: "0", label: "Nenhuma", reps: 0 },
  { id: "1", label: "1", reps: 1 },
  { id: "2", label: "2", reps: 2 },
  { id: "3", label: "3", reps: 3 },
  { id: "4", label: "4", reps: 4 },
  { id: "5", label: "5 a 9", reps: 7 },
  { id: "10", label: "10 ou mais", reps: 15 },
] as const;
export type SpareId = (typeof SPARE)[number]["id"];

export type NextLoad = { kg: number; verdict: "right" | "up" | "down" | "min" };

/**
 * Próxima carga depois de um teste com `kg` nas repetições da ficha. Mesma conta das sugestões
 * (Epley com a folga pedida), entre −20% e +25% por teste. Errar por 1 repetição já é acertar.
 * `min` é a barra vazia: abaixo dela não há como descer.
 */
export function nextLoad(
  kg: number,
  spare: SpareId,
  p: WeekPrescription,
  { dumbbell = false, min = 0 }: { dumbbell?: boolean; min?: number } = {},
): NextLoad {
  const left = SPARE.find((x) => x.id === spare)!.reps;
  const asked = 10 - p.rpe;
  if (left != null && Math.abs(left - asked) <= 1) return { kg, verdict: "right" };
  const r = repsNumber(p);
  const strength = (reps: number) => 1 + reps / 30;
  const raw = left == null ? 0.85 : strength(r + left) / strength(r + asked);
  // Halteres e cargas pequenas mudam de quilo em quilo; o resto, de 2,5 em 2,5.
  const step = dumbbell || kg < 10 ? 1 : 2.5;
  const target = Math.floor((kg * Math.min(1.25, Math.max(0.8, raw))) / step + 1e-9) * step;
  if (raw > 1) return { kg: Math.max(target, kg + step), verdict: "up" };
  const down = Math.max(min, Math.min(target, kg - step));
  return down > 0 && down < kg ? { kg: down, verdict: "down" } : { kg, verdict: "min" };
}

/** `weights` com a carga nas séries que ainda não foram feitas; as marcadas não mudam. */
export function withLoad(s: SessionLog, e: PlannedExercise, kg: number): Record<string, string> {
  const out = { ...s.weights };
  for (const k of setKeys(e))
    if (!s.checked[k]) out[loadKey(s, e.id, k)] = String(kg).replace(".", ",");
  return out;
}

/** Exercício com peso que a pessoa nunca fez: sem carga anterior nem do bloco passado. */
export function needsLoad(
  program: Program,
  sessions: Sessions,
  s: SessionLog,
  e: PlannedExercise,
  i: number,
): boolean {
  if (e.cardio || isTimed(e.p) || (substituteOf(s, e.id) ?? e).ico === "body") return false;
  const h = loadHint(program, sessions, s, e, i, null);
  return h.last == null && h.from == null;
}

/** Exercícios feitos hoje sem peso anotado e sem histórico: da próxima vez não haverá sugestão. */
export function missingLoads(program: Program, sessions: Sessions, i: number): PlannedExercise[] {
  const code = codeAt(program, i),
    s = sessions[i];
  if (!code || !s) return [];
  return exerciseList(program, code, weekOf(i)).filter(
    (e) =>
      needsLoad(program, sessions, s, e, i) &&
      setKeys(e).some((k) => s.checked[k]) &&
      !setKeys(e).some((k) => parseNumber(s.weights[loadKey(s, e.id, k)])),
  );
}

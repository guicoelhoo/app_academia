// Repetições feitas em cada série. Em branco = as da ficha, então só se anota quando foi diferente.
//
// Ficam dentro de `weights` da sessão, como as trocas (substitutes.ts), sem mudar o banco:
//   "rep:ua1-1"                    → repetições da série 1
//   "rep:@supino-reto-halter#ua1-1" → as mesmas, feitas no substituto
// O prefixo vem na frente para nenhuma leitura de carga confundir repetição com peso.
import { parseNumber } from "./format";
import { repsNumber, setKeys, setReps, type PlannedExercise } from "./program/calendar";
import type { WeekPrescription } from "./program/schema";
import { loadKey } from "./substitutes";
import type { SessionLog } from "./types";

type Log = Pick<SessionLog, "weights" | "checked"> | undefined;

export const repsKey = (s: Log, exId: string, setKey: string) => `rep:${loadKey(s, exId, setKey)}`;

/** Prescrição por tempo ("40 s", "20 min"): não há repetições para anotar. */
export const isTimed = (p: WeekPrescription) => !repsNumber(p) || /\d\s*(s|min)\b/.test(p.r);

/** Repetições anotadas na série; null se a pessoa não anotou. Zero vale (tentou e não subiu). */
export function typedReps(s: Log, exId: string, setKey: string): number | null {
  const n = parseInt(s?.weights?.[repsKey(s, exId, setKey)] ?? "", 10);
  return Number.isFinite(n) ? n : null;
}

/** Repetições da série: as anotadas ou, em branco, as da ficha. */
export const repsDone = (s: Log, e: PlannedExercise, setKey: string) =>
  (isTimed(e.p) ? null : typedReps(s, e.id, setKey)) ?? setReps(e.p, setKey);

/**
 * Séries feitas com a maior carga do exercício e a média de repetições delas. `reps` é null quando
 * nenhuma foi anotada: não há nada além da ficha para saber.
 */
export function topSets(s: Log, e: PlannedExercise): { w: number; reps: number | null } | null {
  const sets = setKeys(e)
    .map((k) => ({ k, w: parseNumber(s?.weights?.[loadKey(s, e.id, k)]) ?? 0 }))
    .filter((x) => x.w > 0);
  if (!sets.length) return null;
  const w = Math.max(...sets.map((x) => x.w));
  if (isTimed(e.p)) return { w, reps: null };
  const top = sets.filter((x) => x.w === w);
  if (!top.some((x) => typedReps(s, e.id, x.k) != null)) return { w, reps: null };
  // Carga digitada numa série que nem foi feita não conta como repetições da ficha.
  const did = top.filter((x) => s?.checked?.[x.k] || typedReps(s, e.id, x.k) != null);
  // Pela diferença para o pedido em cada série: numa pirâmide, a média das repetições não diz nada.
  const off = did.reduce((a, x) => a + repsDone(s, e, x.k) - setReps(e.p, x.k), 0) / did.length;
  return { w, reps: repsNumber(e.p) + off };
}

/** Menor e maior número da ficha: "8–10" → 8 e 10; "8" → 8 e 8. */
function range(p: WeekPrescription): [number, number] {
  const m = p.r.match(/^(\d+)\s*[–-]\s*(\d+)/);
  return m ? [Number(m[1]), Number(m[2])] : [repsNumber(p), repsNumber(p)];
}

/**
 * Quanto mudar a carga pelo que sobrou ou faltou de repetições da última vez. Só mexe a partir de
 * 1 repetição de diferença na média (8, 8 e 7 é variação normal), entre −10% e +5%.
 */
export function repsFactor(p: WeekPrescription, reps: number | null): number {
  if (reps == null || isTimed(p)) return 1;
  const [lo, hi] = range(p);
  const asked = reps < lo ? lo : reps > hi ? hi : reps;
  if (Math.abs(reps - asked) < 1) return 1;
  // Epley com a folga pedida (10 − RPE): a mesma força, nas repetições da ficha.
  const strength = (r: number) => 1 + (r + 10 - p.rpe) / 30;
  return Math.max(0.9, Math.min(1.05, strength(reps) / strength(asked)));
}

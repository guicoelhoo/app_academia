// Trocar um exercício no treino do dia (aparelho ocupado, dor), ou nos que faltam do bloco.
//
// A troca fica dentro de `weights` da própria sessão, sem mudar o banco:
//   "swap:ua1"                 → chave do exercício da biblioteca
//   "@supino-reto-halter#ua1-1" → carga da série 1 feita no substituto
// Assim as cargas do substituto nunca se misturam com as do original: não contam como última
// carga, recorde nem gráfico dele. Séries marcadas continuam nas chaves do treino (progresso igual).
import { LIB, LIBRARY, type LibExercise } from "./builder/library";
import { parseNumber } from "./format";
import { BLOCK_DAYS, codeAt, restSeconds, type PlannedExercise } from "./program/calendar";
import type { Program } from "./program/schema";
import type { SessionLog, Sessions } from "./types";

const SWAP = "swap:";
type Loads = Pick<SessionLog, "weights"> | undefined;

/** Exercício da biblioteca feito no lugar deste, ou null. */
export function substituteOf(s: Loads, exId: string): LibExercise | null {
  const key = s?.weights?.[SWAP + exId];
  return key ? (LIB[key] ?? null) : null;
}

/** Chave da carga de uma série, no original ou no substituto. */
export function loadKey(s: Loads, exId: string, setKey: string) {
  const sub = substituteOf(s, exId);
  return sub ? `@${sub.key}#${setKey}` : setKey;
}

/** `weights` com a troca feita (ou desfeita, com null). As cargas já digitadas ficam guardadas. */
export function withSubstitute(
  weights: Record<string, string>,
  exId: string,
  key: string | null,
): Record<string, string> {
  const out = { ...weights };
  if (key) out[SWAP + exId] = key;
  else delete out[SWAP + exId];
  return out;
}

/** Onde vale a troca: só neste treino, ou também nos próximos do bloco que têm o exercício. */
export type SwapScope = "today" | "block";

/**
 * Treinos do bloco que recebem a troca: o de hoje e, no "bloco", os próximos do mesmo tipo
 * (mesmo código de treino, portanto com o mesmo exercício) que ainda não foram concluídos.
 * Treino já feito nunca muda: o histórico fica como foi.
 */
export function swapTargets(
  program: Program,
  sessions: Sessions,
  from: number,
  scope: SwapScope,
): number[] {
  const code = codeAt(program, from);
  if (!code) return [from];
  const out = [from];
  if (scope === "block")
    for (let i = from + 1; i < BLOCK_DAYS; i++)
      if (codeAt(program, i) === code && !sessions[i]?.doneOn) out.push(i);
  return out;
}

/** O `weights` novo de cada treino afetado; quem chama grava um por um. */
export function swapPatches(
  program: Program,
  sessions: Sessions,
  from: number,
  exId: string,
  key: string | null,
  scope: SwapScope,
): Map<number, Record<string, string>> {
  const out = new Map<number, Record<string, string>>();
  for (const i of swapTargets(program, sessions, from, scope))
    out.set(i, withSubstitute(sessions[i]?.weights ?? {}, exId, key));
  return out;
}

/** Maior carga da última vez em que a pessoa fez este substituto, em qualquer treino. */
export function lastSubstituteWeight(sessions: Sessions, key: string, current: number) {
  const past = Object.entries(sessions)
    .filter(([i, s]) => Number(i) !== current && s?.doneOn)
    .sort((a, b) => b[1]!.doneOn!.localeCompare(a[1]!.doneOn!));
  for (const [, s] of past) {
    const v = Object.entries(s!.weights)
      .filter(([k]) => k.startsWith(`@${key}#`))
      .map(([, x]) => parseNumber(x))
      .filter((x): x is number => x != null && x > 0);
    if (v.length) return Math.max(...v);
  }
  return null;
}

const norm = (s: string) =>
  s.split(" (")[0].normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/**
 * Opções do mesmo músculo: primeiro as do mesmo tipo (composto ou isolado), e entre elas as de
 * outro equipamento, porque quase sempre o motivo é o aparelho ocupado.
 */
export function alternativesFor(e: PlannedExercise, inWorkout: string[] = []): LibExercise[] {
  const skip = new Set([e.name, ...inWorkout].map(norm));
  const compound = e.main && restSeconds(e.rest) >= 90;
  const score = (x: LibExercise) => (!!x.compound === compound ? 0 : 2) + (x.ico === e.ico ? 1 : 0);
  return LIBRARY.filter((x) => x.g === e.g && !!x.cardio === !!e.cardio && !skip.has(norm(x.name)))
    .map((x, n) => ({ x, n }))
    .sort((a, b) => score(a.x) - score(b.x) || a.n - b.n)
    .map(({ x }) => x);
}

/** Repetições para o substituto: "por lado" conforme ele é feito, não o original. */
export function repsFor(r: string, sub: LibExercise) {
  const base = r.replace(/ por (braço|perna|lado).*$/, "");
  return sub.uni && /^\d/.test(base) && !/[a-z]/i.test(base) ? `${base} por lado` : base;
}

// Programa de exemplo (fichas reais + atleta anonimizado) para os testes.
import example from "../../scripts/program/athlete.example.json";
import { UPPER_LOWER_4S } from "../../scripts/program/upper-lower-4s";
import { buildProgram } from "./program/build";
import { exerciseList, setKeys, codeAt, weekOf } from "./program/calendar";
import type { Feel, SessionLog, Sessions } from "./types";

export const program = buildProgram(UPPER_LOWER_4S, example);
export const START = program.startDate; // 2026-11-30, segunda

/** Sessão com todas as séries marcadas e a mesma carga em cada uma. */
export function fullSession(
  i: number,
  opts: { kg?: string; feel?: Feel; doneOn?: string; pain?: boolean } = {},
): SessionLog {
  const c = codeAt(program, i)!;
  const t = program.templates[c];
  const checked: Record<string, boolean> = {};
  const weights: Record<string, string> = {};
  t.warmup.forEach((_, n) => (checked[`w${n}`] = true));
  t.cooldown.forEach((_, n) => (checked[`c${n}`] = true));
  for (const e of exerciseList(program, c, weekOf(i)))
    for (const k of setKeys(e)) {
      checked[k] = true;
      if (opts.kg && !e.cardio) weights[k] = opts.kg;
    }
  return {
    checked,
    weights,
    feel: opts.feel ?? null,
    pain: !!opts.pain,
    doneOn: opts.doneOn ?? null,
  };
}

export const sessionsOf = (entries: [number, SessionLog][]): Sessions =>
  Object.fromEntries(entries);

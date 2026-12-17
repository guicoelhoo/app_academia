import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { nextProgram } from "./nextBlock";
import { programSchema } from "./program/schema";
import { achievements, blockRecap, earnedBy, totalsOf, workoutRecap } from "./recap";
import { fullSession, program, START } from "./test-fixtures";
import type { Sessions } from "./types";

const T0 = Date.UTC(2026, 11, 5, 18);
const d = (i: number) => addDays(START, i);
const mains = [...Array(28).keys()].filter(
  (i) => program.weekPattern[i % 7] && program.weekPattern[i % 7] !== "EX",
);
const block = (kg = "50"): Sessions =>
  Object.fromEntries(mains.map((i) => [i, fullSession(i, { kg, doneOn: d(i) })]));
const ids = (a: { id: string; earned?: boolean }[]) =>
  a.filter((x) => x.earned !== false).map((x) => x.id);

describe("resumo do treino", () => {
  it("volume, comparação, séries e recordes do dia", () => {
    const s: Sessions = {
      5: fullSession(5, { kg: "50", doneOn: d(5) }),
      12: {
        ...fullSession(12, { kg: "55", doneOn: d(12) }),
        startedAt: T0,
        finishedAt: T0 + 62 * 60000,
      },
    };
    const prs = { bench: { w: 55, d: d(12) }, squat: { w: 90, d: d(12) } };
    const r = workoutRecap(program, s, prs, 12)!;
    expect(r).toMatchObject({ name: "Upper B", date: d(12), week: 1, minutes: 62 });
    expect(r.volumeDiff).toBeGreaterThan(0);
    expect(r.sets.done).toBe(r.sets.total);
    // Só recordes de exercícios deste treino.
    expect(r.records.map((x) => x.w)).toEqual([55]);
  });

  it("sem conclusão não há resumo; duração absurda fica de fora", () => {
    expect(workoutRecap(program, { 5: fullSession(5) }, {}, 5)).toBeNull();
    const long = {
      ...fullSession(5, { doneOn: d(5) }),
      startedAt: T0,
      finishedAt: T0 + 324 * 60000,
    };
    expect(workoutRecap(program, { 5: long }, {}, 5)).toMatchObject({
      minutes: null,
      volumeDiff: null,
    });
  });
});

describe("retrospectiva do bloco", () => {
  it("soma o bloco e ordena as cargas por quanto cresceram", () => {
    const s = block("50");
    s[19] = fullSession(19, { kg: "60", doneOn: d(19) });
    const r = blockRecap(program, s)!;
    expect(r).toMatchObject({ from: d(0), to: d(27), count: 16, mains: { done: 16, total: 16 } });
    expect(r.loads[0]).toMatchObject({ first: 50, best: 60 });
    expect(r.top!.sets).toBeGreaterThan(0);
    expect(blockRecap(program, {})).toBeNull();
  });
});

describe("conquistas", () => {
  it("o treino que completa a semana destrava a semana, uma vez só", () => {
    const s: Sessions = Object.fromEntries(
      [0, 1, 5, 6].map((i) => [i, fullSession(i, { doneOn: d(i) })]),
    );
    expect(ids(earnedBy(program, s, {}, 6))).toEqual(["weeks-1"]);
    const only0 = { 0: s[0] };
    expect(ids(earnedBy(program, only0, {}, 0))).toEqual(["workouts-1"]);
    expect(earnedBy(program, {}, {}, 0)).toEqual([]);
  });

  it("recorde conta por exercício, e o do dia é do treino do dia", () => {
    const s = { 5: fullSession(5, { doneOn: d(5) }) };
    const prs = { bench: { w: 60, d: d(5) } };
    expect(ids(earnedBy(program, s, prs, 5))).toContain("records-1");
    expect(ids(earnedBy(program, s, { bench: { w: 60, d: d(1) } }, 5))).not.toContain("records-1");
  });

  it("bloco completo e totais passam para o próximo bloco", () => {
    const s = block();
    const now = totalsOf(program, s);
    expect(now).toMatchObject({ workouts: 16, weeks: 4, blocks: 1 });
    const next = programSchema.parse(
      JSON.parse(
        JSON.stringify(
          nextProgram({
            prev: program,
            sessions: s,
            next: program,
            startDate: d(35),
            weight: null,
          }),
        ),
      ),
    );
    expect(totalsOf(next, {})).toEqual(now);
    expect(ids(achievements(next, {}, {}))).toEqual(
      expect.arrayContaining(["workouts-10", "weeks-4", "blocks-1"]),
    );
    expect(totalsOf(next, { 0: fullSession(0, { doneOn: d(35) }) }).workouts).toBe(17);
  });
});

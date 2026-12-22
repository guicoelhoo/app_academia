import { describe, expect, it } from "vitest";
import { composeProgram } from "./builder/compose";
import { TEMPLATES, planFromTemplate } from "./builder/templates";
import { addDays, programDow } from "./dates";
import { answersSchema, NO_ANSWERS } from "./firstAccess";
import { nextProgram } from "./nextBlock";
import { buildSchedule, streak } from "./schedule";
import { parseMeasures, suggestTargets, type Body } from "./targets";
import type { Makeup, Sessions } from "./types";
import { weeklySummary } from "./weekly-summary";

const MONDAY = "2026-12-21";
const body: Body = {
  sex: "f",
  age: 28,
  heightCm: 165,
  weightKg: 62,
  goal: "gain",
  level: "beginner",
  days: 4,
  sessionMin: 60,
};
const targets = suggestTargets(body);
const make = (templateId: string, days: number, today: string) =>
  composeProgram({
    plan: planFromTemplate(templateId, days, 60, targets),
    onboarding: { body, targets },
    name: "Pessoa Nova",
    startDate: MONDAY,
    today,
  }).program;

describe("começar no dia em que criou a conta", () => {
  for (const t of TEMPLATES)
    for (const days of Object.keys(t.patterns).map(Number))
      for (const joinedDay of [0, 1, 2, 3, 4, 5, 6])
        it(`${t.id} ${days}x, entrando no dia ${joinedDay + 1}: treina hoje e não deve nada`, () => {
          const joined = addDays(MONDAY, joinedDay);
          const program = make(t.id, days, joined);
          const first = program.weekPattern.findIndex((c) => c && c !== "EX");
          const makeup: Makeup = { date: joined, idx: first };
          const sessions: Sessions = {};
          const at = (today: string) =>
            buildSchedule({ program, sessions, start: MONDAY, today, makeup });

          expect(at(joined).today).toBe(first);
          // Treina em todo dia previsto até o bloco acabar: nunca aparece falta nem atraso.
          let done = 0;
          for (let n = 0, today = joined; n < 45; n++, today = addDays(today, 1)) {
            const s = at(today);
            expect(s.overdue).toEqual([]);
            for (let d = MONDAY; d < today; d = addDays(d, 1)) expect(s.missedOn(d)).toBe(false);
            if (programDow(today) === 6 && n < 28 - joinedDay) {
              // Check-in de domingo, depois do treino do dia (se houver).
              const after = { ...sessions };
              if (s.today != null && !s.trainedToday)
                after[s.today] = { checked: {}, weights: {}, doneOn: today };
              const idx = joinedDay + n;
              const r = weeklySummary({
                program,
                startDate: MONDAY,
                sessions: after,
                flags: { sleep: {}, protein: {}, soreness: {} },
                meals: {},
                prs: {},
                week: Math.floor(idx / 7),
                todayIdx: idx,
                todayPending: false,
              });
              expect(r.missed).toEqual([]);
              expect(r.mainsDone).toBe(r.mainsTotal);
            }
            if (s.today != null && !s.trainedToday) {
              sessions[s.today] = { checked: {}, weights: {}, doneOn: today };
              done++;
              expect(streak(program, MONDAY, today, at(today), sessions)).toBe(done);
            }
          }
          expect(at(addDays(joined, 45)).finished).toBe(true);
        });

  it("criou a conta à noite e não treinou: o dia não vira falta, o treino fica na fila", () => {
    const program = make("upper-lower", 4, MONDAY);
    const s = buildSchedule({
      program,
      sessions: {},
      start: MONDAY,
      today: addDays(MONDAY, 1),
      makeup: { date: MONDAY, idx: 0 },
    });
    expect(s.missedOn(MONDAY)).toBe(false);
    expect(s.overdue).toEqual([]);
    expect(s.today).toBe(0);
  });

  it("depois de entrar, faltar conta como sempre", () => {
    const joined = addDays(MONDAY, 2);
    const program = make("upper-lower", 4, joined);
    const later = addDays(MONDAY, 7);
    const s = buildSchedule({ program, sessions: {}, start: MONDAY, today: later, makeup: null });
    const planned = [0, 1, 2, 3, 4, 5, 6].filter((i) => program.weekPattern[i]);
    const after = planned.filter((i) => i > programDow(joined));
    expect(s.overdue).toHaveLength(after.length);
    expect(s.overdue[0]).toBe(planned[0]);
    for (const i of after) expect(s.missedOn(addDays(MONDAY, i))).toBe(true);
  });

  it("no bloco seguinte a data de entrada não esconde faltas", () => {
    const prev = make("upper-lower", 4, addDays(MONDAY, 2));
    const start = addDays(MONDAY, 28);
    const next = nextProgram({ prev, sessions: {}, next: prev, startDate: start, weight: null });
    const today = addDays(start, 1);
    const s = buildSchedule({ program: next, sessions: {}, start, today, makeup: null });
    expect(s.missedOn(start)).toBe(true);
    expect(s.overdue).toEqual([0]);
  });
});

describe("medidas digitadas", () => {
  it("aceita vírgula, ponto e altura em metros", () => {
    const value = { age: 30, heightCm: 170, weightKg: 70.5 };
    expect(parseMeasures({ age: "30", heightCm: "1,70", weightKg: "70,5" })).toEqual({
      ok: true,
      value,
    });
    expect(parseMeasures({ age: " 30 ", heightCm: "170", weightKg: "70.5" })).toEqual({
      ok: true,
      value,
    });
  });
  it("diz qual campo está errado", () => {
    const e = (age: string, heightCm: string, weightKg: string) => {
      const r = parseMeasures({ age, heightCm, weightKg });
      return r.ok ? "" : r.error;
    };
    expect(e("12", "170", "70")).toMatch(/idade/);
    expect(e("30,5", "170", "70")).toMatch(/idade/);
    expect(e("30", "17", "70")).toMatch(/altura/);
    expect(e("30", "170", "7o")).toMatch(/peso/);
    expect(e("30", "170", "")).toMatch(/peso/);
  });
});

it("rascunho estragado ou de outro formato é recusado", () => {
  expect(answersSchema.safeParse(NO_ANSWERS).success).toBe(true);
  expect(answersSchema.safeParse(undefined).success).toBe(false);
  expect(answersSchema.safeParse({ ...NO_ANSWERS, step: "age" }).success).toBe(false);
});

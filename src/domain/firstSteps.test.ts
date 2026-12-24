import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import {
  firstSteps,
  nextStep,
  showsFirstSteps,
  skipKey,
  STEP_KEYS,
  STEPS_DAYS,
} from "./firstSteps";
import { nextProgram } from "./nextBlock";
import type { Program } from "./program/schema";
import { fullSession, program, START } from "./test-fixtures";

const old: Program = { ...program, startLoads: undefined, joinedDate: undefined };
const fresh: Program = { ...old, joinedDate: START };
const shows = (p = fresh, today = START, prep = {}, start = START) =>
  showsFirstSteps(p, prep, start, today);

describe("quem vê os primeiros passos", () => {
  it("conta nova, até o prazo", () => {
    expect(shows()).toBe(true);
    expect(shows(fresh, addDays(START, STEPS_DAYS - 1))).toBe(true);
    expect(shows(fresh, addDays(START, STEPS_DAYS))).toBe(false);
  });
  it("conta antiga nunca vê, nem sem treinos", () => expect(shows(old)).toBe(false));
  it("bloco seguinte não mostra de novo", () => {
    const next = nextProgram({
      prev: fresh,
      sessions: {},
      next: fresh,
      startDate: START,
      weight: null,
    });
    expect(next.joinedDate).toBe(START);
    expect(shows(next)).toBe(false);
  });
  it("escondida fica escondida", () =>
    expect(shows(fresh, START, { [STEP_KEYS.hidden]: true })).toBe(false));
  it("quem começa na outra segunda vê antes e conta o prazo a partir dela", () => {
    const start = addDays(START, 7);
    expect(shows(fresh, START, {}, start)).toBe(true);
    expect(shows(fresh, addDays(START, STEPS_DAYS + 6), {}, start)).toBe(true);
  });
  it("quem entrou no meio da semana conta a partir do dia em que entrou", () => {
    const p = { ...fresh, joinedDate: addDays(START, 4) };
    expect(shows(p, addDays(START, STEPS_DAYS + 3))).toBe(true);
    expect(shows(p, addDays(START, STEPS_DAYS + 4))).toBe(false);
  });
});

describe("passos", () => {
  const base = {
    program: fresh,
    sessions: {},
    prep: {},
    install: "ask",
    reminder: "ask",
    friend: false,
  } as const;
  const brief = (o: Partial<Parameters<typeof firstSteps>[0]> = {}) =>
    firstSteps({ ...base, ...o })
      .map((s) => `${s.id}${s.done ? "✓" : ""}`)
      .join(" ");

  it("celular novo: os quatro", () => expect(brief()).toBe("treino instalar lembrete amigo"));
  it("computador ou sem avisos: só o que dá para fazer", () =>
    expect(brief({ install: "none", reminder: "none" })).toBe("treino amigo"));
  it("instalado em outro aparelho aparece feito em todos", () =>
    expect(brief({ install: "none", prep: { [STEP_KEYS.installed]: true } })).toBe(
      "treino instalar✓ lembrete amigo",
    ));
  it("treino marcado e não concluído ainda falta", () => {
    expect(brief({ sessions: { 0: { checked: { w0: true }, weights: {} } } })).toMatch(/^treino /);
    expect(brief({ sessions: { 0: fullSession(0, { doneOn: START }) } })).toMatch(/^treino✓/);
  });
  it("tudo feito: a lista some", () =>
    expect(
      brief({
        sessions: { 0: fullSession(0, { doneOn: START }) },
        install: "done",
        reminder: "done",
        friend: true,
      }),
    ).toBe(""));
});

describe("um passo por vez", () => {
  const steps = [
    { id: "treino", done: false },
    { id: "instalar", done: true },
    { id: "lembrete", done: false },
    { id: "amigo", done: false },
  ] as const;
  it("o primeiro por fazer, sem contar o treino", () =>
    expect(nextStep([...steps], {})).toBe("lembrete"));
  it("pulado não volta", () => {
    expect(nextStep([...steps], { [skipKey("lembrete")]: true })).toBe("amigo");
    expect(
      nextStep([...steps], { [skipKey("lembrete")]: true, [skipKey("amigo")]: true }),
    ).toBeNull();
  });
});

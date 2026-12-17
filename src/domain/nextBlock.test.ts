import { describe, expect, it } from "vitest";
import { convertLoad, nextProgram, startLoads, withExercises } from "./nextBlock";
import { exerciseList } from "./program/calendar";
import { programSchema } from "./program/schema";
import { withSubstitute } from "./substitutes";
import { fullSession, program } from "./test-fixtures";
import type { Sessions } from "./types";

const p = (r: string, rpe: number) => ({ s: 3, r, rpe });
const done = (i: number, kg: string) => fullSession(i, { kg, doneOn: "2026-12-10" });

describe("carga de partida do próximo bloco", () => {
  it("converte para as repetições da semana 1, sem passar do que já foi feito", () => {
    expect(convertLoad(80, p("6", 8), p("8", 7))).toBe(74); // 1RM ≈ 101 → 8 reps a RPE 7
    expect(convertLoad(60, p("10", 8), p("8", 8))).toBe(60); // menos reps não sobe a carga
    expect(convertLoad(60, p("8", 7), p("8", 7))).toBe(60);
    expect(convertLoad(20, p("40 s", 7), p("30 s", 7))).toBe(20);
  });

  it("usa a última semana forte, não a semana leve", () => {
    const s: Sessions = {
      5: done(5, "60"),
      12: done(12, "65"),
      19: done(19, "70"),
      26: done(26, "40"),
    };
    const loads = startLoads(program, s, program);
    const bench = exerciseList(program, "UB", 2).find((e) => e.id === "ub1")!;
    expect(loads.ub1).toBe(convertLoad(70, bench.p, bench.w[0]));
    expect(loads.ub1).toBeGreaterThan(60);
    expect(loads.la1).toBeUndefined(); // nunca feito
    expect(loads.ex6).toBeUndefined(); // cardio
  });

  it("feito com substituto: a carga vai para o substituto, não para o original", () => {
    const s = fullSession(5, { doneOn: "2026-12-05" });
    s.weights = {
      ...withSubstitute({}, "ub1", "supino-reto-halter"),
      "@supino-reto-halter#ub1-1": "30",
    };
    expect(startLoads(program, { 5: s }, program).ub1).toBeUndefined();
    const next = withExercises(program, { ub1: "supino-reto-halter" });
    expect(startLoads(program, { 5: s }, next).ub1).toBe(30);
  });

  it("sem treinar o exercício no bloco, mantém o ponto de partida anterior", () => {
    const prev = { ...program, startLoads: { ub1: 55 } };
    expect(startLoads(prev, {}, program).ub1).toBe(55);
  });
});

describe("programa do próximo bloco", () => {
  it("repete o treino com início, peso e cargas novas, e passa no schema", () => {
    const n = nextProgram({
      prev: program,
      sessions: { 5: done(5, "60") },
      next: program,
      startDate: "2027-01-04",
      weight: { kg: 79.4, date: "2026-12-28" },
    });
    const ok = programSchema.parse(JSON.parse(JSON.stringify(n)));
    expect(ok.startDate).toBe("2027-01-04");
    expect(ok.athlete.startWeight).toBe(79.4);
    expect(ok.startLoads?.ub1).toBe(60);
    expect(ok.templates).toEqual(program.templates);
    expect(ok.nutrition).toEqual(program.nutrition);
  });

  it("trocar exercício mantém séries e repetições e tira o recorde do antigo", () => {
    const n = withExercises(program, { ub1: "supino-maquina" });
    const before = program.templates.UB.main.find((e) => e.id === "ub1")!;
    const after = n.templates.UB.main.find((e) => e.id === "ub1")!;
    expect(after.name).not.toBe(before.name);
    expect(after.w.map((w) => w.s)).toEqual(before.w.map((w) => w.s));
    expect(after.pr).toBeUndefined();
    expect(after.cue).toBeUndefined();
    expect(n.prs.map((x) => x.key)).toContain("bench"); // o recorde antigo continua na lista
    expect(withExercises(program, { ub1: "nao-existe" }).templates).toEqual(program.templates);
  });
});

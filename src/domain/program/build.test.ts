import { describe, expect, it } from "vitest";
import example from "../../../scripts/program/athlete.example.json";
import { UPPER_LOWER_4S } from "../../../scripts/program/upper-lower-4s";
import { buildProgram, checkProgram, estimateMinutes, weeklySets } from "./build";
import type { ProgramBase } from "./schema";

const clone = (): ProgramBase => structuredClone(UPPER_LOWER_4S);

describe("programa Upper/Lower 4 semanas", () => {
  it("passa em todas as regras", () => {
    expect(checkProgram(UPPER_LOWER_4S)).toEqual({ ok: true, errors: [], soft: [] });
  });

  it("tem os minutos e as séries do bloco original", () => {
    const p = buildProgram(UPPER_LOWER_4S, example);
    expect(p.templates.UA.minutes).toEqual([70, 75, 75, 56]);
    expect(p.templates.LA.minutes).toEqual([68, 72, 75, 52]);
    expect(p.templates.EX.minutes).toEqual([69, 74, 74, 56]);
    expect(p.templates.UB.minutes).toEqual([71, 74, 74, 55]);
    expect(p.templates.LB.minutes).toEqual([68, 72, 74, 51]);
    expect([0, 1, 2, 3].map((wk) => weeklySets(UPPER_LOWER_4S, wk))).toEqual([90, 96, 99, 56]);
  });

  it("junta recordes de partida do perfil e deixa os demais vazios", () => {
    const p = buildProgram(UPPER_LOWER_4S, example);
    expect(p.prs.find((x) => x.key === "squat")?.w).toBe(60);
    expect(p.prs.find((x) => x.key === "bench")?.w).toBeNull();
  });
});

describe("regras que barram o programa", () => {
  it("sessão acima do limite de tempo", () => {
    const b = clone();
    b.templates.UA.acc[0].w[1].s = 9;
    expect(estimateMinutes(b.templates.UA, 1)).toBeGreaterThan(75);
    expect(checkProgram(b).errors.join()).toMatch(/UA semana 2/);
  });

  it("deload fora de 50 a 60% do total da semana 3", () => {
    const b = clone();
    for (const t of Object.values(b.templates))
      for (const e of [...t.main, ...t.acc]) e.w[3].s = e.w[2].s;
    expect(checkProgram(b).errors.join()).toMatch(/deload/);
  });

  it("dois treinos de alta demanda seguidos, inclusive domingo → segunda", () => {
    const b = clone();
    b.weekPattern = ["LA", "UB", "EX", null, null, "UA", "LB"];
    expect(checkProgram(b).errors.join()).toMatch(/alta demanda/);
    const c = clone();
    c.weekPattern = ["UB", "UA", "EX", null, null, "LB", "LA"];
    expect(checkProgram(c).errors.join()).toMatch(/dias 6 e 0/);
  });

  it("id de exercício aposentado", () => {
    const b = clone();
    b.templates.UA.acc[0].id = "ua2";
    expect(checkProgram(b).errors.join()).toMatch(/aposentado ua2/);
  });

  it("perfil inválido é rejeitado pelo schema", () => {
    expect(() => buildProgram(UPPER_LOWER_4S, { ...example, startDate: "30/11/2026" })).toThrow();
  });
});

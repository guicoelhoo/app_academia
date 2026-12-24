import { describe, expect, it } from "vitest";
import { effortText, isFirstWorkout, nextLoad, SPARE, withLoad } from "./firstWorkout";
import { parseNumber } from "./format";
import { nextProgram } from "./nextBlock";
import { exerciseList } from "./program/calendar";
import type { WeekPrescription } from "./program/schema";
import { withSubstitute } from "./substitutes";
import { fullSession, program, START } from "./test-fixtures";
import type { SessionLog } from "./types";

const p = (rpe: number, r = "8"): WeekPrescription => ({ s: 3, r, rpe });
const fresh = { ...program, startLoads: undefined };

describe("quem vê o guia", () => {
  it("só quem nunca concluiu um treino", () => {
    expect(isFirstWorkout(fresh, {})).toBe(true);
    expect(isFirstWorkout(fresh, { 0: { checked: { w0: true }, weights: {} } })).toBe(true);
    expect(isFirstWorkout(fresh, { 0: fullSession(0, { doneOn: START }) })).toBe(false);
  });
  it("bloco seguinte ainda sem treinos não é o primeiro", () => {
    const next = nextProgram({
      prev: fresh,
      sessions: {},
      next: fresh,
      startDate: START,
      weight: null,
    });
    expect(isFirstWorkout(next, {})).toBe(false);
  });
});

describe("esforço em palavras", () => {
  it.each([
    [6, "Pare quando ainda sairiam 4 repetições"],
    [7, "Pare quando ainda sairiam 3 repetições"],
    [7.5, "Pare quando ainda sairiam 2 ou 3 repetições"],
    [8.5, "Pare quando ainda sairiam 1 ou 2 repetições"],
    [9, "Pare quando ainda sairia 1 repetição"],
    [9.5, "Pare quando ainda sairia no máximo 1 repetição"],
    [10, "Vá até não sair mais nenhuma repetição"],
  ])("RPE %s", (rpe, text) => expect(effortText(p(rpe))).toBe(text));
  it.each([
    [6, "Pare com folga, sem perder a postura"],
    [7, "Puxado, mas sem perder a postura"],
    [8, "Puxado, mas sem perder a postura"],
    [8.5, "Quase no seu limite, sem perder a postura"],
  ])("prancha, RPE %s", (rpe, text) => expect(effortText(p(rpe, "40 s"))).toBe(text));
});

describe("achar a primeira carga", () => {
  it("dentro de 1 repetição do pedido, a carga fica", () => {
    for (const s of ["2", "3", "4"] as const)
      expect(nextLoad(40, s, p(7))).toEqual({ kg: 40, verdict: "right" });
  });
  it("sobe quando sobrou, mais quanto mais sobrou, até 25%", () => {
    const five = nextLoad(40, "5", p(7)).kg;
    const ten = nextLoad(40, "10", p(7)).kg;
    expect(five).toBeGreaterThan(40);
    expect(ten).toBeGreaterThan(five);
    expect(ten).toBeLessThanOrEqual(50);
  });
  it("desce quando faltou", () => {
    expect(nextLoad(40, "0", p(7))).toMatchObject({ verdict: "down" });
    expect(nextLoad(40, "fail", p(7)).kg).toBeLessThan(nextLoad(40, "0", p(7)).kg);
  });
  it("carga leve anda ao menos um degrau, de quilo em quilo", () => {
    expect(nextLoad(4, "5", p(7), { dumbbell: true })).toEqual({ kg: 5, verdict: "up" });
    expect(nextLoad(12, "fail", p(7), { dumbbell: true }).kg).toBe(10);
  });
  it("não desce da barra nem chega a zero", () => {
    expect(nextLoad(20, "fail", p(7), { min: 20 })).toEqual({ kg: 20, verdict: "min" });
    expect(nextLoad(22.5, "fail", p(7), { min: 20 })).toEqual({ kg: 20, verdict: "down" });
    expect(nextLoad(1, "fail", p(7), { dumbbell: true })).toEqual({ kg: 1, verdict: "min" });
  });
  it("sempre na direção certa e dentro do limite", () => {
    // Um expect só no fim: um por caso são milhares, e com a máquina ocupada passava dos 5 s.
    const wrong: unknown[] = [];
    for (let kg = 1; kg <= 200; kg += 0.5)
      for (const { id } of SPARE)
        for (const rpe of [6, 7, 7.5, 8, 8.5]) {
          const n = nextLoad(kg, id, p(rpe, "10–12 por lado"));
          const direction =
            n.verdict === "up" ? n.kg > kg : n.verdict === "down" ? n.kg < kg : n.kg === kg;
          if (!(n.kg > 0) || !direction || !(n.kg <= Math.max(kg * 1.25, kg + 2.5)))
            wrong.push({ kg, id, rpe, n });
        }
    expect(wrong).toEqual([]);
  });
});

describe("pôr a carga nas séries", () => {
  const e = exerciseList(program, "LA", 0).find((x) => x.id === "la1")!;
  const s: SessionLog = { checked: { "la1-1": true }, weights: { "la1-1": "20", "la2-1": "9" } };
  it("só nas que faltam, sem mexer no resto", () => {
    const w = withLoad(s, e, 22.5);
    expect(w["la1-1"]).toBe("20");
    expect(w["la2-1"]).toBe("9");
    expect(w["la1-2"]).toBe("22,5");
    expect(parseNumber(w["la1-2"])).toBe(22.5);
  });
  it("no substituto, a carga é dele", () => {
    const w = withLoad({ ...s, weights: withSubstitute({}, "la1", "leg-press") }, e, 60);
    expect(w["@leg-press#la1-2"]).toBe("60");
    expect(w["la1-2"]).toBeUndefined();
  });
});

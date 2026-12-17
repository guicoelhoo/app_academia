import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { estimatedMax, muscleSets, recovery, restLabel, strength } from "./insights";
import { fullSession, program, START } from "./test-fixtures";
import type { Sessions } from "./types";

const d = (i: number) => addDays(START, i);
const p = (r: string, rpe: number) => ({ s: 3, r, rpe });

describe("força estimada", () => {
  it("usa repetições e RPE", () => {
    expect(estimatedMax(100, p("1", 10))).toBe(100);
    expect(estimatedMax(80, p("6", 8))).toBeCloseTo(101.3, 1);
    // A mesma carga com mais folga indica mais força.
    expect(estimatedMax(80, p("6", 7))!).toBeGreaterThan(estimatedMax(80, p("6", 8))!);
  });

  it("não estima por tempo, com muitas repetições ou sem carga", () => {
    expect(estimatedMax(20, p("40 s", 7))).toBeNull();
    expect(estimatedMax(20, p("15", 8))).toBeNull();
    expect(estimatedMax(0, p("8", 8))).toBeNull();
  });

  it("evolução por exercício, sem a semana leve", () => {
    const s: Sessions = {
      5: fullSession(5, { kg: "60", doneOn: d(5) }),
      12: fullSession(12, { kg: "62,5", doneOn: d(12) }),
      26: fullSession(26, { kg: "40", doneOn: d(26) }),
    };
    const bench = strength(program, s).find((x) => x.id === "ub1")!;
    expect(bench.points.map((x) => x.w)).toEqual([60, 62.5]);
    expect(bench.change).toBeGreaterThan(0);
    expect(strength(program, {})).toEqual([]);
    expect(strength(program, { 5: s[5] }).find((x) => x.id === "ub1")!.change).toBeNull();
  });
});

describe("séries por músculo na semana", () => {
  it("a meta é a da ficha; o Extra só conta se foi feito", () => {
    const none = muscleSets(program, {}, 0);
    expect(none.every((x) => x.done === 0 && x.planned > 0)).toBe(true);
    const withEx = muscleSets(program, { 2: fullSession(2, { doneOn: d(2) }) }, 0);
    const sum = (a: typeof none) => a.reduce((n, x) => n + x.planned, 0);
    expect(sum(withEx)).toBeGreaterThan(sum(none));
    // Semana leve prevê menos.
    expect(sum(muscleSets(program, {}, 3))).toBeLessThan(sum(none));
  });

  it("conta só as séries marcadas", () => {
    const s = fullSession(5, { doneOn: d(5) });
    delete s.checked["ub1-1"];
    const full = muscleSets(program, { 5: fullSession(5, { doneOn: d(5) }) }, 0);
    const less = muscleSets(program, { 5: s }, 0);
    const chest = (a: typeof full) => a.find((x) => x.group === "Peito")!;
    expect(chest(less).done).toBe(chest(full).done - 1);
    expect(chest(less).planned).toBe(chest(full).planned);
  });
});

describe("recuperação", () => {
  const end = Date.UTC(2026, 11, 5, 20);
  const s = (o = {}): Sessions => ({
    5: { ...fullSession(5, { doneOn: d(5) }), finishedAt: end, ...o },
  });
  const h = (n: number) => end + n * 3_600_000;
  const chest = (sessions: Sessions, now: number) =>
    recovery(program, sessions, now).find((x) => x.group === "Peito");

  it("melhora com o tempo e some quando recupera", () => {
    expect(chest(s(), h(0))!.ready).toBe(0);
    expect(chest(s(), h(24))!.ready).toBeGreaterThan(0);
    expect(chest(s(), h(100))).toBeUndefined();
    expect(recovery(program, s(), h(1)).some((x) => x.group === "Quadríceps")).toBe(false);
  });

  it("treino brutal pede mais tempo; relógio atrasado não estoura", () => {
    expect(chest(s({ feel: "brutal" }), h(10))!.hoursLeft).toBeGreaterThan(
      chest(s(), h(10))!.hoursLeft,
    );
    expect(chest(s(), h(-5))!.ready).toBe(0);
  });

  it("rótulos", () => {
    expect([0.2, 10.4, 30, 50].map(restLabel)).toEqual(["~1 h", "~10 h", "~1 dia", "~2 dias"]);
  });
});

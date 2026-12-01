import { describe, expect, it } from "vitest";
import { asymmetry, daysSinceLast, scanDelta, sortScans, type BodyScan } from "./bodyScan";

// Valores do relatório de exemplo (29/09/2026).
const sep: BodyScan = {
  date: "2026-09-29",
  weight: 81.55,
  fat: 20.4,
  fatPct: 25,
  muscle: 34.4,
  visceral: 8,
  segments: {
    fat: { la: 1.2, ra: 1.2, tr: 10.5, ll: 2.9, rl: 2.6 },
    muscle: { la: 3.1, ra: 3.1, tr: 27, ll: 9.2, rl: 10.2 },
  },
};
const oct: BodyScan = { date: "2026-10-29", weight: 80.4, fat: 19.5, fatPct: 24.3, muscle: 34.6 };

describe("bioimpedância", () => {
  it("diferença entre duas medições, só do que existe nas duas", () => {
    expect(scanDelta(sep, oct)).toEqual({ weight: -1.15, fat: -0.9, fatPct: -0.7, muscle: 0.2 });
  });

  it("assimetria: perna direita com ~10% mais músculo; braços iguais", () => {
    const [arms, legs] = asymmetry(sep.segments!.muscle);
    expect(arms).toMatchObject({ pair: "braços", bigger: null, pct: 0 });
    expect(legs).toMatchObject({
      pair: "pernas",
      left: 9.2,
      right: 10.2,
      bigger: "direita",
      pct: 9.8,
    });
  });

  it("assimetria ignora pares incompletos", () => {
    expect(asymmetry({ la: 3 })).toEqual([]);
    expect(asymmetry(undefined)).toEqual([]);
  });

  it("ordena por data e conta dias desde a última", () => {
    expect(sortScans([oct, sep]).map((s) => s.date)).toEqual(["2026-09-29", "2026-10-29"]);
    expect(daysSinceLast([sep, oct], "2026-12-01")).toBe(33);
    expect(daysSinceLast([], "2026-12-01")).toBeNull();
  });
});

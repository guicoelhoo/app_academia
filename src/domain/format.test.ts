import { describe, expect, it } from "vitest";
import { ago } from "./format";

describe("ago", () => {
  const now = new Date(2026, 11, 17, 12, 0).getTime();
  const back = (min: number) => ago(new Date(now - min * 60_000).toISOString(), now);
  it("minutos, horas, dias e data", () => {
    expect([0, 5, 60, 23 * 60 + 59, 24 * 60, 3 * 24 * 60].map(back)).toEqual([
      "agora",
      "há 5 min",
      "há 1 h",
      "há 23 h",
      "há 1 dia",
      "há 3 dias",
    ]);
    expect(back(8 * 24 * 60)).toBe("9/12");
  });
  it("relógio do aparelho atrasado não vira tempo negativo", () => {
    expect(back(-10)).toBe("agora");
  });
});

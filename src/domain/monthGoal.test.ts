import { describe, expect, it } from "vitest";
import { groupGoal, monthEnd, suggestedGoal, weekDays } from "./monthGoal";

describe("meta do mês em conjunto", () => {
  it("sugere pelos dias da ficha, sem o Extra e pelo tamanho do mês", () => {
    const four = ["UA", "LA", null, "UB", "LB", "EX", null] as const;
    expect(suggestedGoal([...four], "2026-12-25")).toBe(18); // 4 × 31 ÷ 7
    expect(suggestedGoal([...four], "2027-02-10")).toBe(16); // 4 × 28 ÷ 7
    expect(suggestedGoal(Array(7).fill(null), "2026-12-25")).toBe(1);
    expect(suggestedGoal(Array(7).fill("UA"), "2026-12-25")).toBe(31);
  });
  it("soma as metas e os dias; passar da meta não estoura a barra", () => {
    expect(
      groupGoal([
        { goal: 18, days: 9 },
        { goal: 12, days: 3 },
      ]),
    ).toEqual({ goal: 30, days: 12, left: 18, pct: 40 });
    expect(groupGoal([{ goal: 10, days: 13 }])).toEqual({ goal: 10, days: 13, left: 0, pct: 100 });
    expect(groupGoal([]).pct).toBe(0);
  });
  it("a semana vai de segunda a domingo, mesmo na virada do mês", () => {
    const week = ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"];
    expect(weekDays("2027-01-01").slice(0, 5)).toEqual(week);
    expect(weekDays("2027-01-03")[0]).toBe("2026-12-28"); // domingo ainda é a mesma semana
    expect(monthEnd("2026-12-25")).toBe("2026-12-31");
    expect(monthEnd("2027-02-01")).toBe("2027-02-28");
  });
});

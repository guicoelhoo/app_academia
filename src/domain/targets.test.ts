import { describe, expect, it } from "vitest";
import { activityFactor, bmr, suggestTargets, type Body } from "./targets";

const homem: Body = {
  sex: "m",
  age: 30,
  heightCm: 180,
  weightKg: 81.5,
  goal: "cut",
  level: "intermediate",
  days: 5,
  sessionMin: 75,
};
const mulher: Body = { ...homem, sex: "f", age: 28, heightCm: 173, weightKg: 67 };

describe("metas sugeridas", () => {
  it("metabolismo basal pela fórmula de Mifflin-St Jeor", () => {
    expect(bmr(homem)).toBeCloseTo(1795, 0);
    expect(bmr(mulher)).toBeCloseTo(1450.25, 2);
  });

  it("fator de atividade pelos dias de treino", () => {
    expect([1, 3, 5, 6].map(activityFactor)).toEqual([1.2, 1.375, 1.55, 1.725]);
  });

  it("perder gordura: déficit de 20%, proteína 2 g/kg, macros fecham as calorias", () => {
    const t = suggestTargets(mulher);
    expect(t.kcal).toBe(1800); // o plano do treinador da Larissa diz 1.650–1.800
    expect(t.p).toBe(135); // o mesmo do plano dela
    const total = t.p * 4 + t.c * 4 + t.g * 9;
    expect(Math.abs(total - t.kcal)).toBeLessThan(10);
    expect(t.water).toBe(9);
  });

  it("ganhar massa come mais que manter, que come mais que perder", () => {
    const k = (goal: Body["goal"]) => suggestTargets({ ...homem, goal }).kcal;
    expect(k("gain")).toBeGreaterThan(k("maintain"));
    expect(k("maintain")).toBeGreaterThan(k("cut"));
  });

  it("água fica entre 6 e 16 copos", () => {
    expect(suggestTargets({ ...homem, weightKg: 40 }).water).toBe(6);
    expect(suggestTargets({ ...homem, weightKg: 200 }).water).toBe(16);
  });
});

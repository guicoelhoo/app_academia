import { describe, expect, it } from "vitest";
import { dayToRepeat, foodKey, lastOption, searchFoods, usedFoods } from "./foods";
import type { Program } from "./program/schema";

const food = (name: string, kcal = 100) => ({ id: name + kcal, name, kcal, p: 1, c: 2, g: 3 });
const opt = (n: string, kcal: number) => ({ n, i: "", kcal, p: 10, c: 10, g: 10 });
const meal = (id: string) => ({ id, name: id, time: "", opts: [opt("A", 300), opt("B", 400)] });
const program = { nutrition: { meals: [meal("cafe"), meal("almoco")] } } as unknown as Program;
const T = "2026-12-25";

describe("registro rápido de comida", () => {
  it("junta o mesmo alimento escrito de outro jeito, com os valores da última vez", () => {
    expect(foodKey(" Pão  de Queijo")).toBe("pao de queijo");
    const list = usedFoods(
      {
        "2026-12-24": [food("pao de queijo", 150)],
        "2026-12-20": [food("Pão de Queijo", 120), food("Banana")],
      },
      T,
    );
    expect(list.map((f) => [f.name, f.kcal])).toEqual([
      ["pao de queijo", 150],
      ["Banana", 100],
    ]);
    expect(list[0]).not.toHaveProperty("id");
  });
  it("os mais usados primeiro, mas só contando os últimos 60 dias", () => {
    const old = Object.fromEntries(
      ["01", "02", "03"].map((d) => [`2026-08-${d}`, [food("Antigo")]]),
    );
    const list = usedFoods(
      { ...old, "2026-12-23": [food("Ovo")], "2026-12-24": [food("Whey")] },
      T,
    );
    expect(list.map((f) => f.name)).toEqual(["Whey", "Ovo", "Antigo"]);
  });
  it("busca sem ligar para acento, com os que começam assim na frente", () => {
    const foods = [food("Pão com ovo"), food("Ovo cozido"), food("Maçã")];
    expect(searchFoods(foods, "OVO").map((f) => f.name)).toEqual(["Ovo cozido", "Pão com ovo"]);
    expect(searchFoods(foods, "maca")).toHaveLength(1);
    expect(searchFoods(foods, " ")).toHaveLength(3);
  });
  it("a última opção da refeição, só de antes do dia e que ainda exista", () => {
    const meals = {
      "2026-12-20": { cafe: 0 },
      "2026-12-22": { cafe: 1 },
      "2026-12-23": { cafe: 7 },
      "2026-12-26": { cafe: 0 },
    };
    expect(lastOption(meals, program.nutrition.meals[0], T)).toBe(1);
    expect(lastOption(meals, program.nutrition.meals[0], "2026-12-21")).toBe(0);
    expect(lastOption(meals, program.nutrition.meals[1], T)).toBeNull();
  });
  it("repete o dia anotado mais recente, até uma semana antes", () => {
    const log = {
      meals: { "2026-12-22": { cafe: 1, sumiu: 0 }, "2026-12-24": { sumiu: 0 } },
      extras: { "2026-12-22": [food("Whey", 120)], "2026-12-25": [food("Hoje")] },
    };
    const day = dayToRepeat(program, log, T)!;
    expect([day.date, day.planned, day.kcal]).toEqual(["2026-12-22", [["cafe", 1]], 520]);
    expect(day.extras.map((f) => f.name)).toEqual(["Whey"]);
    expect(dayToRepeat(program, log, "2026-12-30")!.date).toBe("2026-12-25");
    expect(dayToRepeat(program, { meals: {}, extras: {} }, T)).toBeNull();
    expect(dayToRepeat(program, log, "2027-01-10")).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { platesFor, warmupSets } from "./loads";

describe("anilhas por lado", () => {
  it("monta a carga com as maiores anilhas primeiro", () => {
    expect(platesFor(100, 20)).toEqual({ perSide: [25, 15], total: 100 });
    expect(platesFor(62.5, 20)).toEqual({ perSide: [20, 1.25], total: 62.5 });
    expect(platesFor(20, 20)).toEqual({ perSide: [], total: 20 });
  });
  it("sem a anilha certa, fica no mais perto sem passar", () => {
    expect(platesFor(62.5, 20, [20, 10, 5])).toEqual({ perSide: [20], total: 60 });
    expect(platesFor(61, 20)).toEqual({ perSide: [20], total: 60 });
    expect(platesFor(15, 20)).toEqual({ perSide: [], total: 20 });
  });
});

describe("séries de aquecimento", () => {
  it("com barra: barra vazia, 50% e 70%", () => {
    expect(warmupSets(80, 20).map((s) => [s.kg, s.reps])).toEqual([
      [20, 10],
      [40, 5],
      [55, 3],
    ]);
  });
  it("carga leve não repete nem passa da barra", () => {
    expect(warmupSets(30, 20).map((s) => s.kg)).toEqual([20]);
    expect(warmupSets(20, 20)).toEqual([]);
    expect(warmupSets(0, 20)).toEqual([]);
  });
  it("sem barra: 50% e 70%, no passo do equipamento", () => {
    expect(warmupSets(25, null, 1).map((s) => [s.kg, s.reps])).toEqual([
      [13, 8],
      [18, 5],
    ]);
  });
});

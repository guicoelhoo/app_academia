import { describe, expect, it } from "vitest";
import { exerciseList, setKeys, type PlannedExercise } from "./program/calendar";
import { alternativesFor, withSubstitute } from "./substitutes";
import { program } from "./test-fixtures";
import type { SessionLog } from "./types";
import { canAdvance, effortScale, nextItem, splitReps, topLoad, wantsLoad } from "./workoutFlow";

const exs = exerciseList(program, "UA", 0);
const cool = program.templates.UA.cooldown.length;
const none: SessionLog = { checked: {}, weights: {} };
const doing = (list: PlannedExercise[], weights: Record<string, string> = {}): SessionLog => ({
  checked: Object.fromEntries(list.flatMap(setKeys).map((k) => [k, true])),
  weights,
});
const loaded = exs.find((e) => wantsLoad(none, e))!;
const last = setKeys(loaded).at(-1)!;

describe("o que abre depois", () => {
  it("ao entrar, o primeiro exercício por fazer", () => {
    expect(nextItem(none, exs, cool, null)).toBe(exs[0].id);
    expect(nextItem(doing(exs.slice(0, 2)), exs, cool, null)).toBe(exs[2].id);
  });
  it("segue a partir do que terminou e volta aos pulados", () => {
    expect(nextItem(doing([exs[2]]), exs, cool, exs[2].id)).toBe(exs[3].id);
    expect(nextItem(doing(exs.slice(1)), exs, cool, exs.at(-1)!.id)).toBe(exs[0].id);
    expect(nextItem(none, exs, cool, "warm")).toBe(exs[0].id);
  });
  it("no fim, o desaquecimento; com tudo feito, nada", () => {
    const all = doing(exs);
    expect(nextItem(all, exs, cool, exs.at(-1)!.id)).toBe("cool");
    expect(nextItem(all, exs, cool, "cool")).toBeNull();
    for (let n = 0; n < cool; n++) all.checked[`c${n}`] = true;
    expect(nextItem(all, exs, cool, null)).toBeNull();
  });
});

describe("passar ao próximo sozinho", () => {
  it("espera o peso da última série", () => {
    expect(canAdvance(doing([loaded]), loaded, last)).toBe(false);
    expect(canAdvance(doing([loaded], { [last]: "0" }), loaded, last)).toBe(false);
    expect(canAdvance(doing([loaded], { [last]: "42,5" }), loaded, last)).toBe(true);
  });
  it("não passa com série faltando", () => {
    const s = doing([loaded], { [last]: "40" });
    delete s.checked[setKeys(loaded)[0]];
    expect(canAdvance(s, loaded, last)).toBe(false);
  });
  it("peso do corpo, tempo e cardio não esperam", () => {
    for (const e of [
      { ...loaded, ico: "body" as const },
      { ...loaded, p: { ...loaded.p, r: "40 s" } },
      { ...loaded, cardio: true },
    ])
      expect(canAdvance(doing([e]), e, last)).toBe(true);
  });
  it("no exercício trocado, vale o peso do substituto", () => {
    const alt = alternativesFor(loaded, []).find((a) => a.ico !== "body")!;
    const swapped = withSubstitute({}, loaded.id, alt.key);
    const s = doing([loaded], { ...swapped, [last]: "40" });
    expect(canAdvance(s, loaded, last)).toBe(false);
    s.weights[`@${alt.key}#${last}`] = "30";
    expect(canAdvance(s, loaded, last)).toBe(true);
    expect(topLoad(s, loaded)).toBe(30);
  });
});

describe("textos", () => {
  it("separa o número do resto", () => {
    expect(splitReps("8")).toEqual({ big: "8", rest: "" });
    expect(splitReps("12/10/8 por lado")).toEqual({ big: "12/10/8", rest: "por lado" });
    expect(splitReps("10–12 por perna")).toEqual({ big: "10–12", rest: "por perna" });
    expect(splitReps("20 (10 por lado)")).toEqual({ big: "20", rest: "10 por lado" });
    expect(splitReps("40 s")).toEqual({ big: "40 s", rest: "" });
    expect(splitReps("10 min leve")).toEqual({ big: "10 min", rest: "leve" });
    expect(splitReps("até a falha")).toEqual({ big: "até a falha", rest: "" });
  });
  it("escala: inteiro marca uma linha, quebrado marca duas, e a semana leve cabe", () => {
    const on = (rpe: number) => effortScale(rpe).flatMap((r) => (r.on ? [r.rpe] : []));
    expect(on(7)).toEqual([7]);
    expect(on(7.5)).toEqual([8, 7]);
    expect(on(10)).toEqual([10]);
    expect(on(5)).toEqual([5]);
    expect(effortScale(8).map((r) => r.rpe)).toEqual([10, 9, 8, 7, 6]);
    expect(effortScale(5).at(-1)).toMatchObject({ rpe: 5, label: "Sairiam mais 5" });
  });
});

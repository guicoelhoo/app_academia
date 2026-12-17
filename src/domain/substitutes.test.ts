import { describe, expect, it } from "vitest";
import { LIB } from "./builder/library";
import { exerciseList } from "./program/calendar";
import {
  alternativesFor,
  lastSubstituteWeight,
  loadKey,
  repsFor,
  substituteOf,
  withSubstitute,
} from "./substitutes";
import { fullSession, program } from "./test-fixtures";
import { lastWeight, progressOf, sessionVolume } from "./training";

const exs = exerciseList(program, "UB", 0);
const bench = exs.find((e) => e.id === "ub1")!;

describe("trocar exercício no treino do dia", () => {
  it("sugere o mesmo músculo, outro equipamento antes, sem repetir o treino", () => {
    const alts = alternativesFor(
      bench,
      exs.map((e) => e.name),
    );
    expect(alts.length).toBeGreaterThan(3);
    expect(alts.every((a) => a.g === "Peito")).toBe(true);
    expect(alts[0]).toMatchObject({ compound: true });
    expect(alts[0].ico).not.toBe("barbell");
    expect(alts.map((a) => a.key)).not.toContain("supino-reto-barra");
  });

  it("todo exercício do programa de exemplo tem opção", () => {
    for (const c of ["UA", "LA", "EX", "UB", "LB"] as const)
      for (const e of exerciseList(program, c, 0))
        expect(alternativesFor(e).length, e.name).toBeGreaterThan(0);
  });

  it("a carga do substituto não entra no histórico do original", () => {
    const s = fullSession(5, { doneOn: "2026-12-05" });
    s.weights = withSubstitute({}, "ub1", "supino-reto-halter");
    s.weights[loadKey(s, "ub1", "ub1-1")] = "30";
    expect(substituteOf(s, "ub1")?.name).toBe(LIB["supino-reto-halter"].name);
    expect(lastWeight({ 5: s }, "ub1", 12)).toBeNull();
    expect(lastSubstituteWeight({ 5: s }, "supino-reto-halter", 12)).toBe(30);
    expect(lastSubstituteWeight({ 5: s }, "supino-reto", 12)).toBeNull();
    // Conta no volume do treino, não no volume do exercício original; o progresso não muda.
    expect(sessionVolume(program, { 5: s }, 5)).toBe(30 * parseInt(bench.p.r, 10));
    expect(sessionVolume(program, { 5: s }, 5, "ub1")).toBe(0);
    expect(progressOf(program, { 5: s }, 5).setsLeft).toEqual([]);
  });

  it("desfazer volta às cargas do original", () => {
    const w = withSubstitute({ "ub1-1": "60" }, "ub1", "supino-reto-halter");
    expect(loadKey({ weights: w }, "ub1", "ub1-1")).toBe("@supino-reto-halter#ub1-1");
    expect(withSubstitute(w, "ub1", null)).toEqual({ "ub1-1": "60" });
    expect(substituteOf({ weights: { "swap:ub1": "nao-existe" } }, "ub1")).toBeNull();
  });

  it("repetições por lado seguem o substituto", () => {
    expect(repsFor("12 por braço", LIB["remada-curvada"])).toBe("12");
    expect(repsFor("10–12", LIB["remada-unilateral"])).toBe("10–12 por lado");
    expect(repsFor("40 s", LIB["prancha-lateral"])).toBe("40 s");
  });
});

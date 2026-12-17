import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { exportSheets } from "./exportData";
import { strength } from "./insights";
import { startLoads } from "./nextBlock";
import { exerciseList } from "./program/calendar";
import { repsFactor, repsKey, topSets, typedReps } from "./reps";
import { lastSubstituteWeight, withSubstitute } from "./substitutes";
import { fullSession, program, START } from "./test-fixtures";
import { lastWeight, loadHint, prRepsFor, sessionVolume } from "./training";
import type { SessionLog } from "./types";

const d = (i: number) => addDays(START, i);
const blank: SessionLog = { checked: {}, weights: {} };
// Agachamento (la1): dia 1 na semana 1, dia 8 na semana 2.
const squat = (wk = 0) => exerciseList(program, "LA", wk).find((e) => e.id === "la1")!;
const asked = parseInt(squat().p.r, 10);
/** Sessão do dia 1 com 60 kg em tudo e as repetições dadas no agachamento, série a série. */
function day1(reps: (number | null)[]) {
  const s = fullSession(1, { kg: "60", doneOn: d(1) });
  reps.forEach((r, n) => {
    if (r != null) s.weights[repsKey(s, "la1", `la1-${n + 1}`)] = String(r);
  });
  return s;
}
const all = (r: number) => Array<number>(squat().p.s).fill(r);
const hint = (s: SessionLog, t: "up" | "down" | null = null) =>
  loadHint(program, { 1: s }, blank, squat(1), 8, t);

describe("repetições feitas", () => {
  it("em branco nada muda; anotada igual à ficha também não", () => {
    const v = sessionVolume(program, { 1: day1([]) }, 1);
    expect(sessionVolume(program, { 1: day1(all(asked)) }, 1)).toBe(v);
    expect(hint(day1([])).suggested).toBe(60);
    expect(hint(day1([])).reps).toBeNull();
    expect(hint(day1(all(asked))).suggested).toBe(60);
  });

  it("volume usa o que foi feito, e zero conta como zero", () => {
    const v = sessionVolume(program, { 1: day1([]) }, 1);
    expect(sessionVolume(program, { 1: day1([asked - 2]) }, 1)).toBe(v - 120);
    expect(sessionVolume(program, { 1: day1([0]) }, 1)).toBe(v - 60 * asked);
  });

  it("repetição nunca é lida como carga", () => {
    const s = day1(all(asked));
    expect(lastWeight({ 1: s }, "la1", 8)).toBe(60);
    s.weights = withSubstitute(s.weights, "la1", "leg-press");
    s.weights["@leg-press#la1-1"] = "20";
    s.weights[repsKey(s, "la1", "la1-1")] = "30";
    expect(lastSubstituteWeight({ 1: s }, "leg-press", 8)).toBe(20);
    expect(typedReps(s, "la1", "la1-1")).toBe(30);
  });

  it("força estimada pela melhor série do dia", () => {
    const max = (s: SessionLog) => strength(program, { 1: s }).find((x) => x.id === "la1")!;
    expect(max(day1(all(asked - 2))).now).toBeLessThan(max(day1([])).now);
    const mixed = max(day1([asked + 2, asked - 2]));
    expect(mixed.now).toBeGreaterThan(max(day1([])).now);
    expect(mixed.points[0].r).toBe(String(asked + 2));
  });
});

describe("carga sugerida pelas repetições", () => {
  it("faltou: desce; sobrou: sobe; uma série um pouco abaixo não mexe", () => {
    expect(hint(day1(all(asked - 2))).suggested).toBeLessThan(60);
    expect(hint(day1(all(asked - 2))).reps).toBe(asked - 2);
    expect(hint(day1(all(asked + 2))).suggested).toBeGreaterThan(60);
    expect(hint(day1([null, asked - 1])).suggested).toBe(60);
  });

  it("não passa de −10% nem de +5%, e não soma com o jeito que o treino foi sentido", () => {
    expect(hint(day1(all(0)), "down").suggested).toBe(54);
    expect(hint(day1(all(asked + 10)), "up").suggested).toBe(63);
    // Treinos fáceis, mas faltou repetição: não sobe.
    expect(hint(day1(all(asked - 2)), "up").suggested).toBeLessThan(60);
    expect(hint(day1(all(asked + 4)), "down").suggested).toBe(54);
  });

  it("dentro da faixa da ficha não muda; por tempo, nunca", () => {
    expect(repsFactor({ s: 3, r: "8–10", rpe: 8 }, 10)).toBe(1);
    expect(repsFactor({ s: 3, r: "8–10", rpe: 8 }, 6)).toBeLessThan(1);
    expect(repsFactor({ s: 3, r: "40 s", rpe: 8 }, 10)).toBe(1);
  });

  it("vale também para o substituto", () => {
    const past = day1([]);
    past.weights = withSubstitute(past.weights, "la1", "leg-press");
    for (let n = 1; n <= squat().p.s; n++) {
      past.weights[`@leg-press#la1-${n}`] = "100";
      past.weights[repsKey(past, "la1", `la1-${n}`)] = String(asked - 2);
    }
    const now = { checked: {}, weights: withSubstitute({}, "la1", "leg-press") };
    const h = loadHint(program, { 1: past }, now, squat(1), 8, null);
    expect(h.last).toBe(100);
    expect(h.suggested).toBeLessThan(100);
  });

  it("série com carga digitada e não feita fica fora da média", () => {
    const s = day1([asked - 2]);
    for (let n = 2; n <= squat().p.s; n++) delete s.checked[`la1-${n}`];
    expect(topSets(s, squat())!.reps).toBe(asked - 2);
  });
});

describe("recorde, próximo bloco e planilha", () => {
  it("o recorde de hoje guarda as repetições da melhor série", () => {
    const prs = { squat: { w: 60, r: 8, d: d(1) } };
    expect(prRepsFor(prs, day1(all(5)), squat(), d(1))?.record.r).toBe(5);
    expect(prRepsFor(prs, day1([]), squat(), d(1))).toBeNull();
    expect(prRepsFor(prs, day1(all(5)), squat(), d(2))).toBeNull(); // recorde de outro dia
  });

  it("o próximo bloco parte do que foi feito", () => {
    const load = (s: SessionLog) => startLoads(program, { 1: s }, program).la1;
    expect(load(day1(all(asked - 3)))).toBeLessThan(load(day1([])));
  });

  it("a planilha mostra só o que foi anotado", () => {
    const blocks = [{ program, start: START, sessions: { 1: day1([6]) } }];
    const x = { blocks, program, weights: {}, scans: [], prs: {}, meals: {}, daily: {} };
    const t = exportSheets({ ...x, checkins: [], wins: [] }).find((s) => s.name === "Cargas")!;
    const col = t.head.indexOf("Repetições anotadas");
    expect(t.rows.map((r) => r[col]).filter((v) => v != null)).toEqual([6]);
  });
});

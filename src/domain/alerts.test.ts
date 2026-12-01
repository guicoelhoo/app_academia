import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { executionAlerts, finishAlerts, finishDecision } from "./alerts";
import { mealsTotals, proteinHit } from "./nutrition";
import { fullSession, program, sessionsOf, START } from "./test-fixtures";
import { weeklySummary } from "./weekly-summary";
import { fmt, fmtLong, nf, parseNumber, short } from "./format";

const d = (i: number) => addDays(START, i);

describe("avisos da execução", () => {
  it("dor muscular ≥ 8, dor no último treino, deload e bônus", () => {
    const s = sessionsOf([[0, fullSession(0, { doneOn: d(0), pain: true })]]);
    const texts = executionAlerts({
      program,
      sessions: s,
      i: 1,
      startDate: START,
      sorenessToday: 8,
    }).map((a) => a.text);
    expect(texts.some((t) => t.startsWith("Dor muscular 8/10"))).toBe(true);
    expect(texts.some((t) => t.includes("Upper A de 30/11"))).toBe(true);
    expect(
      executionAlerts({ program, sessions: {}, i: 21, startDate: START }).some((a) =>
        a.text.includes("deload"),
      ),
    ).toBe(true);
    expect(
      executionAlerts({ program, sessions: {}, i: 2, startDate: START }).some((a) =>
        a.text.includes("bônus"),
      ),
    ).toBe(true);
  });

  it("nenhum texto fala em chat ou técnico", () => {
    const s = sessionsOf([[0, { ...fullSession(0), feel: "brutal", pain: true, checked: {} }]]);
    const all = [
      ...executionAlerts({ program, sessions: s, i: 1, startDate: START, sorenessToday: 9 }),
      ...finishAlerts(program, s, 0),
    ].map((a) => a.text);
    expect(all.join(" ")).not.toMatch(/chat|técnico|me conta|me fala/i);
  });
});

describe("finalizar com séries puladas", () => {
  it("primeira tentativa pede o motivo; com nota ou na segunda, conclui", () => {
    expect(finishDecision({ checked: {}, weights: {} }, 3)).toBe("ask-reason");
    expect(finishDecision({ checked: {}, weights: {}, skipAck: true }, 3)).toBe("complete");
    expect(finishDecision({ checked: {}, weights: {}, notes: "aparelho ocupado" }, 3)).toBe(
      "complete",
    );
    expect(finishDecision({ checked: {}, weights: {} }, 0)).toBe("complete");
  });

  it("lista os exercícios que ficaram", () => {
    const s = sessionsOf([[0, { checked: {}, weights: {}, skipAck: true }]]);
    expect(finishAlerts(program, s, 0)[0].text).toMatch(
      /^Ficaram 18 séries sem marcar \(Puxada frente pegada aberta/,
    );
  });
});

describe("nutrição", () => {
  it("soma a 1ª opção de cada refeição e os extras", () => {
    const planned = Object.fromEntries(program.nutrition.meals.map((m) => [m.id, 0]));
    const t = mealsTotals(program, {
      planned,
      extra: [{ n: "fruta", kcal: 80, p: 1, c: 20, g: 0 }],
    });
    expect(t).toEqual({ kcal: 2060 + 80, p: 162 + 1, c: 220 + 20, g: 56, any: true });
    expect(proteinHit(program, false, { planned, extra: [] })).toBe(true);
    expect(proteinHit(program, false, undefined)).toBe(false);
  });
});

describe("resumo semanal", () => {
  it("conta treinos, faltas, sensações e recordes da semana", () => {
    const s = sessionsOf([
      [0, fullSession(0, { doneOn: d(0), feel: "brutal" })],
      [2, fullSession(2, { doneOn: d(2), feel: "easy" })],
      [5, fullSession(5, { doneOn: d(5), feel: "right", pain: true })],
    ]);
    const r = weeklySummary({
      program,
      startDate: START,
      sessions: s,
      flags: { sleep: { [d(0)]: true }, protein: {}, soreness: { [d(0)]: 6, [d(1)]: 8 } },
      meals: {},
      prs: { squat: { w: 65, d: d(1) } },
      week: 0,
      todayIdx: 6,
    });
    expect(r).toMatchObject({
      mainsTotal: 4,
      mainsDone: 2,
      missed: [{ i: 1, name: "Lower A" }],
      todayPending: true,
      extraDone: true,
      feels: { easy: 1, right: 1, brutal: 1 },
      sorenessAvg: 7,
      sleepNights: 1,
      painSessions: 1,
      prs: 1,
    });
  });
});

describe("formatação pt-BR", () => {
  it("datas e números", () => {
    expect(fmt("2026-12-06")).toBe("6/12");
    expect(fmtLong("2026-12-06")).toBe("6 de dez");
    expect(nf(81.4, 1)).toBe("81,4");
    expect(short(1234)).toBe("1,2k");
    expect(short(12345)).toBe("12k");
    expect(parseNumber("52,5")).toBe(52.5);
    expect(parseNumber("")).toBeNull();
  });
});

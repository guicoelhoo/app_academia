import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { codeAt, dayIndex, restSeconds, sessionKeys } from "./program/calendar";
import { fullSession, program, sessionsOf, START } from "./test-fixtures";
import {
  bestPr,
  lastWeight,
  prUpdateFor,
  previousVolume,
  progressOf,
  sessionVolume,
  suggestedWeight,
  trend,
} from "./training";

const d = (i: number) => addDays(START, i);

describe("calendário do bloco", () => {
  it("datas de referência", () => {
    expect(dayIndex(START, "2026-11-29")).toBe(-1); // antes do bloco
    expect(codeAt(program, dayIndex(START, "2026-11-30"))).toBe("UA");
    expect(codeAt(program, dayIndex(START, "2026-12-03"))).toBeNull(); // quinta: descanso
    expect(codeAt(program, dayIndex(START, "2026-12-06"))).toBe("LB"); // domingo
    expect(codeAt(program, dayIndex(START, "2027-01-05"))).toBeNull(); // bloco concluído
  });

  it("série extra da esquerda entra nas chaves", () => {
    const keys = sessionKeys(program, 1).sets; // Lower A, semana 1
    expect(keys).toContain("la2-x1");
    expect(keys.filter((k) => k.startsWith("la2-"))).toHaveLength(4);
  });

  it("descanso do cronômetro usa a média da faixa", () => {
    expect(restSeconds("2–3 min")).toBe(150);
    expect(restSeconds("90 s")).toBe(90);
    expect(restSeconds("—")).toBe(0);
  });
});

describe("progresso e volume", () => {
  it("sessão completa e sessão vazia", () => {
    const s = sessionsOf([[0, fullSession(0, { kg: "50" })]]);
    const p = progressOf(program, s, 0);
    expect(p.setsLeft).toEqual([]);
    expect(p.done).toBe(p.total);
    expect(progressOf(program, {}, 0).setsDone).toBe(0);
  });

  it("volume = carga × reps das séries marcadas; anterior vem da mesma ficha", () => {
    const s = sessionsOf([
      [0, fullSession(0, { kg: "10", doneOn: d(0) })],
      [7, fullSession(7, { kg: "10" })],
    ]);
    expect(sessionVolume(program, s, 0)).toBeGreaterThan(0);
    expect(previousVolume(program, s, 7)).toBe(sessionVolume(program, s, 0));
    expect(sessionVolume(program, s, 0, "ua1")).toBe(10 * 8 * 3);
  });
});

describe("autorregulação", () => {
  const three = (feel: "easy" | "brutal") =>
    sessionsOf([0, 1, 5].map((i) => [i, fullSession(i, { feel, doneOn: d(i), kg: "40" })]));

  it("3 Brutal seguidos → −10%; 3 Fácil → +5%; misto → nada", () => {
    expect(trend(program, three("brutal"), 6)).toBe("down");
    expect(trend(program, three("easy"), 6)).toBe("up");
    const mixed = three("easy");
    mixed[1]!.feel = "right";
    expect(trend(program, mixed, 6)).toBeNull();
  });

  it("carga sugerida arredonda para 0,5 kg", () => {
    expect(suggestedWeight(52.5, "down")).toBe(47.5);
    expect(suggestedWeight(40, "up")).toBe(42);
    expect(suggestedWeight(null, "up")).toBeNull();
  });

  it("última carga é a maior da sessão mais recente", () => {
    const s = sessionsOf([[0, { checked: {}, weights: { "ua1-1": "50", "ua1-2": "52,5" } }]]);
    expect(lastWeight(s, "ua1", 7)).toBe(52.5);
    expect(lastWeight(s, "ua1", 0)).toBeNull();
  });
});

describe("recordes", () => {
  it("carga maior que o recorde atual vira recorde; menor não", () => {
    const up = prUpdateFor(program, {}, "LA", "la1", "62,5", d(1), 1);
    expect(up).toEqual({ key: "squat", record: { w: 62.5, r: 8, d: d(1) } });
    expect(prUpdateFor(program, {}, "LA", "la1", "55", d(1), 1)).toBeNull();
    expect(prUpdateFor(program, {}, "LA", "la3", "90", d(1), 1)).toBeNull(); // sem pr
  });

  it("sem registro próprio, vale o ponto de partida do perfil", () => {
    expect(bestPr(program, {}, "squat")?.w).toBe(60);
    expect(bestPr(program, {}, "bench")).toBeNull();
  });
});

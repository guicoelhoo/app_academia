import { describe, expect, it } from "vitest";
import { homeReminder } from "./homeReminder";

type Opts = Parameters<typeof homeReminder>[0];
const base: Opts = {
  state: "todo",
  first: false,
  blockOver: false,
  open: null,
  checkin: false,
  prep: false,
  step: false,
  weightDays: 1,
  scanDays: null,
  next: true,
};
const kind = (o: Partial<Opts>) => homeReminder({ ...base, ...o })?.kind ?? null;

describe("lembrete do Início", () => {
  it("primeiro treino: avisa que o app guia, antes de qualquer outra coisa", () =>
    expect(kind({ first: true, checkin: true, step: true, weightDays: 9 })).toBe("guide"));
  it("antes do bloco: a preparação e depois os primeiros passos", () => {
    expect(kind({ state: "before", first: true, prep: true, step: true })).toBe("prep");
    expect(kind({ state: "before", first: true, step: true })).toBe("step");
    expect(kind({ state: "before", first: true, weightDays: 9, next: false })).toBeNull();
  });
  it("treino deixado aberto vem antes de tudo, menos do fim do bloco", () => {
    expect(homeReminder({ ...base, open: 9, first: true, checkin: true })).toEqual({
      kind: "open",
      slot: 9,
    });
    expect(kind({ open: 9, state: "done", blockOver: true })).toBe("nextBlock");
  });
  it("domingo: o check-in vem antes dos passos e do peso", () =>
    expect(kind({ checkin: true, step: true, weightDays: 9 })).toBe("checkin"));
  it("dia de treino: peso entre 7 e 29 dias, depois bioimpedância, depois o próximo", () => {
    expect(homeReminder({ ...base, weightDays: 8, scanDays: 40 })).toEqual({
      kind: "weight",
      days: 8,
    });
    expect(kind({ weightDays: 6 })).toBe("next");
    expect(kind({ weightDays: 30, scanDays: 30 })).toBe("scan");
    expect(kind({ weightDays: 90, scanDays: 60 })).toBe("next");
  });
  it("treinou ou descansa: o próximo treino vem antes do peso", () => {
    expect(kind({ state: "done", weightDays: 9 })).toBe("next");
    expect(kind({ state: "rest", weightDays: 9 })).toBe("next");
    expect(kind({ state: "rest", step: true })).toBe("step");
  });
  it("fim do bloco", () => {
    expect(kind({ state: "done", blockOver: true, checkin: true, next: false })).toBe("nextBlock");
    expect(kind({ state: "over", weightDays: 9, next: false })).toBe("weight");
    expect(kind({ state: "over", next: false })).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { buildSchedule, swapOptions } from "./schedule";
import { fullSession, program, sessionsOf, START } from "./test-fixtures";
import {
  durationMin,
  elapsedSec,
  finishPastPatch,
  finishPatch,
  isLeftOpen,
  noonOf,
  realDay,
  sortLeftOpen,
  startAfter,
} from "./timing";
import type { SessionLog } from "./types";

const at = (day: string, time: string) => new Date(`${day}T${time}:00`).getTime();
const MIN = 60_000;
const d0 = START;
const d7 = addDays(START, 7);
const log = (o: Partial<SessionLog> = {}): SessionLog => ({ checked: {}, weights: {}, ...o });

describe("relógio do treino", () => {
  it("conta enquanto o treino está em andamento e some passado o limite", () => {
    const s = log({ startedAt: at(d0, "18:00") });
    expect(elapsedSec(s, at(d0, "18:10") + 5000)).toBe(605);
    expect(elapsedSec(s, at(d0, "22:00"))).toBe(4 * 3600);
    expect(elapsedSec(s, at(d7, "18:54"))).toBeNull();
    expect(elapsedSec(log(), at(d0, "18:00"))).toBeNull();
    expect(elapsedSec({ ...s, doneOn: d0 }, at(d0, "18:10"))).toBeNull();
  });

  it("a duração ignora zero e relógio esquecido, inclusive nos treinos já gravados", () => {
    const from = at(d0, "18:00");
    const dur = (min: number) => durationMin({ startedAt: from, finishedAt: from + min * MIN });
    expect(dur(62)).toBe(62);
    expect(dur(240)).toBe(240);
    expect(dur(241)).toBeNull();
    expect(dur(0)).toBeNull();
    expect(durationMin(undefined)).toBeNull();
  });

  it("desmarcar tudo zera; marcar de novo depois do limite recomeça", () => {
    const s = log({ startedAt: at(d0, "18:00") });
    expect(startAfter(log(), { w0: true }, 5000)).toBe(5000);
    expect(startAfter(s, { w0: true }, at(d0, "19:00"))).toBe(s.startedAt);
    expect(startAfter(s, {}, at(d0, "19:00"))).toBeNull();
    expect(startAfter(s, { w0: true }, at(d0, "23:00"))).toBe(at(d0, "23:00"));
  });
});

describe("treino deixado aberto", () => {
  it("só depois de virar o dia e passar do limite", () => {
    const s = log({ startedAt: at(d0, "23:30") });
    const next = addDays(d0, 1);
    expect(isLeftOpen(s, next, at(next, "00:40"))).toBe(false);
    expect(isLeftOpen(s, next, at(next, "09:00"))).toBe(true);
    const early = log({ startedAt: at(d0, "06:00") });
    expect(isLeftOpen(early, d0, at(d0, "20:00"))).toBe(false);
    expect(isLeftOpen({ ...s, doneOn: d0 }, next, at(next, "09:00"))).toBe(false);
  });

  it("sem série feita volta a zero, com as cargas; com séries, a pessoa decide", () => {
    const peek = log({ checked: { w0: true }, weights: { x: "40" }, startedAt: at(d0, "10:00") });
    const half = { ...fullSession(2), startedAt: at(addDays(d0, 2), "10:00") };
    const older = { ...fullSession(0), startedAt: at(d0, "10:00") };
    const raw = sessionsOf([
      [0, older],
      [1, peek],
      [2, half],
    ]);
    const r = sortLeftOpen(program, raw, d7, at(d7, "18:00"));
    expect(r.open).toEqual([2, 0]);
    expect(r.sessions[1]).toEqual({ ...peek, checked: {}, startedAt: null });
    expect(r.sessions[2]).toBe(half);
    expect(raw[1]).toBe(peek);
    // Nada aberto: devolve os mesmos registros, sem recalcular as telas.
    const none = sessionsOf([[0, fullSession(0, { doneOn: d0 })]]);
    expect(sortLeftOpen(program, none, d7, at(d7, "18:00")).sessions).toBe(none);
  });

  it("concluir grava no dia em que foi feito e deixa o treino de hoje livre", () => {
    const now = at(d7, "18:00");
    const s = { ...fullSession(2), startedAt: at(addDays(d0, 2), "10:00") };
    const done = { ...s, ...finishPatch(s, d7, now) };
    expect(done.doneOn).toBe(addDays(d0, 2));
    expect(durationMin(done)).toBeNull();
    const sessions = sessionsOf([[2, done]]);
    const q = buildSchedule({ program, sessions, start: START, today: d7, makeup: null });
    expect(q.trainedToday).toBe(false);
    expect(q.today).not.toBeNull();
    expect(swapOptions(program, sessions, q, true, "block")).not.toContain(2);
  });

  it("concluir no dia grava hoje, com a duração", () => {
    const s = log({ checked: { w0: true }, startedAt: at(d0, "18:00") });
    const p = finishPatch(s, d0, at(d0, "19:05"));
    expect(p.doneOn).toBe(d0);
    expect(durationMin({ ...s, ...p })).toBe(65);
    expect(finishPatch(log(), d0, 9000)).toEqual({ doneOn: d0, finishedAt: 9000, startedAt: 9000 });
  });

  it("registro de outro dia: sem duração, e largado no meio fica aberto naquele dia", () => {
    const next = addDays(d0, 1);
    const done = log(finishPastPatch(d0));
    expect(done.doneOn).toBe(d0);
    expect(durationMin(done)).toBeNull();
    expect(realDay(done)).toBeNull();
    const half = { ...fullSession(0), startedAt: noonOf(d0) };
    const r = sortLeftOpen(program, sessionsOf([[0, half]]), next, at(next, "00:10"));
    expect(r.open).toEqual([0]);
    expect(finishPatch(half, next, at(next, "00:10")).doneOn).toBe(d0);
  });

  it("concluído dias depois de começar: aponta o dia certo", () => {
    const s = { startedAt: at(d0, "10:00"), finishedAt: at(d7, "18:00"), doneOn: d7 };
    expect(realDay(s)).toBe(d0);
    expect(realDay({ ...s, doneOn: d0, finishedAt: null })).toBeNull();
    const night = addDays(d0, 1);
    expect(
      realDay({ startedAt: at(d0, "23:30"), finishedAt: at(night, "00:40"), doneOn: night }),
    ).toBeNull();
  });
});

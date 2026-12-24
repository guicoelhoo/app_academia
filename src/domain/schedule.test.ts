import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import {
  buildSchedule,
  canRegisterOn,
  pastOptions,
  streak,
  swapOptions,
  weekCount,
} from "./schedule";
import { finishPastPatch } from "./timing";
import { fullSession, program, START } from "./test-fixtures";
import type { Makeup, Sessions } from "./types";

// Semana do exemplo: seg UA, ter LA, qua Extra, qui/sex descanso, sáb UB, dom LB.
const d = (i: number) => addDays(START, i);
/** { slot: dia em que foi feito } */
const did = (o: Record<number, number>): Sessions =>
  Object.fromEntries(
    Object.entries(o).map(([i, day]) => [i, fullSession(Number(i), { doneOn: d(day) })]),
  );
const at = (day: number, sessions: Sessions, makeup: Makeup = null) =>
  buildSchedule({ program, sessions, start: START, today: d(day), makeup });
const plan = (s: ReturnType<typeof at>, slots: number[]) => slots.map((i) => s.dateOf(i));
const WEEK1 = { 0: 0, 1: 1, 2: 2, 5: 5, 6: 6 };

describe("agenda em fila", () => {
  it("sem faltas, cada treino fica na data original", () => {
    const s = at(7, did(WEEK1));
    expect(s.today).toBe(7);
    expect(s.pending.every((i) => s.dateOf(i) === d(i))).toBe(true);
    expect(s).toMatchObject({ week: 1, end: d(27), overdue: [], finished: false });
    expect(at(-2, {}).dateOf(0)).toBe(d(0)); // antes do bloco
  });

  it("caso real: faltou na semana 2 e fez um treino da 3 → volta para a semana 2", () => {
    // Semana 2: só UA. Semana 3: LA (15) na terça. Hoje é quinta (17), descanso.
    const s = at(17, did({ ...WEEK1, 7: 7, 15: 15 }));
    expect(s.week).toBe(1);
    expect(s.today).toBeNull();
    expect(s.overdue).toEqual([8, 12, 13, 14]);
    // sáb, dom e seg terminam a semana 2; a 3 recomeça na terça e usa a quarta (dia do Extra).
    expect(plan(s, [8, 12, 13])).toEqual([d(19), d(20), d(21)]);
    expect(plan(s, [14, 19, 20])).toEqual([d(22), d(23), d(26)]);
    expect(plan(s, [21, 22, 26, 27])).toEqual([d(27), d(28), d(29), d(30)]);
    expect(s.end).toBe(d(30));
    expect(s.dateOf(16)).toBeNull(); // Extra de semana que passou não volta
    expect(s.slotOn(d(15))).toBe(15); // o feito continua no dia em que foi feito
  });

  it("feito em outro dia: o calendário marca o dia real, não o previsto", () => {
    const s = at(1, did({ 0: 1 })); // Upper A de segunda, feito na terça
    expect(s.slotOn(d(1))).toBe(0);
    expect(s.slotOn(d(0))).toBeNull();
    expect(s.missedOn(d(0))).toBe(true);
    expect(s.trainedToday).toBe(true);
    expect(s.dateOf(1)).toBe(d(2)); // Lower A segue amanhã, no lugar do Extra
    expect(s.dateOf(5)).toBe(d(5)); // e o sábado volta à data original
  });

  it("faltou: hoje oferece o que ficou para trás, não o próximo", () => {
    expect(at(1, {}).today).toBe(0);
    expect(at(40, did(WEEK1)).today).toBe(7); // continua depois do 28º dia
  });

  it("treino adiantado não puxa os outros nem conta falta", () => {
    const s = at(4, did({ 0: 0, 1: 1, 5: 3 })); // Upper B de sábado feito na quinta
    expect(s.dateOf(6)).toBe(d(6));
    const sun = at(6, did({ 0: 0, 1: 1, 5: 3 }));
    expect(sun.missedOn(d(5))).toBe(false);
    expect(streak(program, START, d(6), sun, did({ 0: 0, 1: 1, 5: 3 }))).toBe(3);
  });

  it("troca do dia: o escolhido fica hoje e a fila segue amanhã", () => {
    const s = at(1, {}, { date: d(1), idx: 5 });
    expect(s.today).toBe(5);
    expect(s.dateOf(0)).toBe(d(2));
    expect(at(2, {}, { date: d(1), idx: 5 }).today).toBe(0); // troca de ontem não vale
  });

  it("nunca dois treinos no mesmo dia, e todo principal pendente tem data", () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const slots = [...Array(28).keys()].filter((i) => program.weekPattern[i % 7]);
    for (let n = 0; n < 500; n++) {
      const today = Math.floor(rnd() * 45);
      const sessions: Sessions = {};
      const days = [...Array(today + 1).keys()];
      for (const i of slots)
        if (rnd() < 0.5 && days.length) {
          const [day] = days.splice(Math.floor(rnd() * days.length), 1);
          sessions[i] = { checked: {}, weights: {}, doneOn: d(day) };
        }
      const s = at(today, sessions);
      const dates = s.pending.map((i) => s.dateOf(i)!);
      expect(new Set(dates).size).toBe(dates.length);
      expect(dates.every((x) => x >= d(today) && (!s.trainedToday || x > d(today)))).toBe(true);
      const mains = slots.filter((i) => program.weekPattern[i % 7] !== "EX" && !sessions[i]);
      expect(s.pending.filter((i) => program.weekPattern[i % 7] !== "EX")).toEqual(mains);
    }
  });

  it("bloco termina quando todos os principais foram feitos", () => {
    const all = Object.fromEntries(
      [...Array(28).keys()]
        .filter((i) => program.weekPattern[i % 7] && program.weekPattern[i % 7] !== "EX")
        .map((i) => [i, i + 2]),
    );
    expect(at(31, did(all))).toMatchObject({ finished: true, today: null, end: d(29) });
    // Terminou antes da hora: o Extra que sobrou, com data futura, não segura o bloco.
    const early = Object.fromEntries(Object.keys(all).map((i, n) => [i, n]));
    expect(at(17, did(early))).toMatchObject({ finished: true, pending: [] });
  });
});

describe("trocar o treino de hoje", () => {
  const sessions = did({ ...WEEK1, 9: 9 }); // semana 2: só o Extra; hoje é sábado (12)
  const s = at(12, sessions);

  it("oferece os que faltam até a semana atual, fora o de hoje", () => {
    expect(s.today).toBe(7);
    expect(swapOptions(program, sessions, s, true)).toEqual([8, 12, 13]);
  });

  it("com o bloco todo, inclui as próximas semanas", () => {
    const opts = swapOptions(program, sessions, s, true, "block");
    expect(opts.slice(0, 4)).toEqual([8, 12, 13, 14]);
    expect(opts.at(-1)).toBe(27);
  });

  it("um treino por dia, e nada antes do bloco", () => {
    const done = { ...sessions, ...did({ 7: 12 }) };
    expect(swapOptions(program, done, at(12, done), true)).toEqual([]);
    expect(swapOptions(program, {}, at(-1, {}), false)).toEqual([]);
  });
});

describe("registrar treino em dia passado", () => {
  const can = (day: number, iso: string, sessions: Sessions = {}, p = program) =>
    canRegisterOn(p, START, d(day), at(day, sessions), iso);

  it("só dia do bloco que já passou, sem outro treino", () => {
    const s = did({ 0: 0 });
    expect(can(3, d(1), s)).toBe(true);
    expect(can(3, d(2), s)).toBe(true);
    expect(can(3, d(0), s)).toBe(false);
    expect(can(3, d(3), s)).toBe(false);
    expect(can(3, d(4), s)).toBe(false);
    expect(can(3, addDays(START, -1), s)).toBe(false);
    expect(can(3, "ontem", s)).toBe(false);
  });

  it("não antes de a pessoa entrar, e continua valendo depois de treinar hoje", () => {
    const joined = { ...program, joinedDate: d(2) };
    expect(can(4, d(1), {}, joined)).toBe(false);
    expect(can(4, d(2), {}, joined)).toBe(true);
    expect(can(3, d(1), did({ 0: 3 }))).toBe(true);
  });

  it("oferece o que falta até a semana atual, com o de hoje e o Extra atrasado", () => {
    const s = did({ 0: 0 });
    expect(at(8, s).today).toBe(1);
    const options = (day: number, on: number, x: Sessions) =>
      pastOptions(program, START, x, at(day, x), d(on));
    expect(options(8, 3, s)).toEqual([1, 2, 5, 6]);
    // Fila atrasada: um dia da 2ª semana oferece também os treinos dela.
    expect(options(9, 8, s)).toEqual(expect.arrayContaining([1, 6, 7, 8]));
    expect(options(9, 8, s).every((i) => i < 14)).toBe(true);
    const week = options(6, 3, did(WEEK1));
    expect(week.length).toBeGreaterThan(0);
    expect(week.every((i) => i >= 7 && i < 14)).toBe(true);
  });

  it("registrar ontem o que estava na vez de hoje passa hoje para o próximo", () => {
    const s: Sessions = { ...did({ 0: 0 }) };
    s[1] = { ...fullSession(1), ...finishPastPatch(d(4)) };
    const q = at(5, s);
    expect(q.dateOf(1)).toBe(d(4));
    expect(q.today).toBe(5);
    expect(q.trainedToday).toBe(false);
  });
});

describe("ofensiva", () => {
  const of = (day: number, o: Record<number, number>) =>
    streak(program, START, d(day), at(day, did(o)), did(o));

  it("descanso, Extra e hoje pendente não quebram; falta quebra", () => {
    expect(of(6, { 0: 0, 1: 1, 5: 5 })).toBe(3);
    expect(of(8, { 0: 0, 1: 1, 5: 5, 6: 6 })).toBe(0); // faltou na segunda da semana 2
  });

  it("treinar num dia de folga compensa a falta anterior", () => {
    expect(of(5, { 0: 0, 1: 3 })).toBe(2); // faltou na terça, fez na quinta
    expect(of(5, { 0: 1 })).toBe(1); // faltou na segunda e treinou só na terça
  });
});

describe("n de N treinos da semana", () => {
  const count = (day: number, sessions: Sessions, makeup: Makeup = null) =>
    weekCount(program, START, START, at(day, sessions, makeup), sessions);

  it("sem faltas: feitos e previstos, com o Extra", () => {
    expect(count(0, {})).toEqual({ done: 0, total: 5 });
    expect(count(6, did(WEEK1))).toEqual({ done: 5, total: 5 });
  });
  it("recuperar a falta num dia de folga não aumenta o total", () => {
    // Fez segunda, faltou terça; na quinta (folga) escolhe o de terça.
    const s = did({ 0: 0 });
    expect(count(3, s)).toEqual({ done: 1, total: 4 });
    expect(count(3, s, { date: d(3), idx: 1 })).toEqual({ done: 1, total: 4 });
    expect(count(3, did({ 0: 0, 1: 3 }))).toEqual({ done: 2, total: 4 });
  });
  it("uma reposição só apaga uma falta", () => {
    // Faltou segunda e terça; fez um na quinta.
    expect(count(3, did({ 0: 3 }))).toEqual({ done: 1, total: 4 });
  });
});

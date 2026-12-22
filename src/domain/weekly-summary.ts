// Resumo da semana em números para o diário de domingo (substitui o coachReply do legado).
import { codeAt, dateOfIndex } from "./program/calendar";
import type { Program } from "./program/schema";
import { proteinHit } from "./nutrition";
import { beforeJoining } from "./schedule";
import type { DailyFlags, MealsDay, PrRecord, Sessions } from "./types";
import { dayIndex } from "./program/calendar";

export type WeeklySummary = {
  week: number; // 0..3
  mainsTotal: number;
  mainsDone: number;
  missed: { i: number; name: string }[]; // já passaram e não foram feitos
  todayPending: boolean;
  extraDone: boolean;
  feels: { easy: number; right: number; brutal: number };
  sorenessAvg: number | null;
  sleepNights: number;
  proteinDays: number;
  painSessions: number;
  prs: number;
};

export function weeklySummary(opts: {
  program: Program;
  startDate: string;
  sessions: Sessions;
  flags: DailyFlags;
  meals: Record<string, MealsDay | undefined>;
  prs: Record<string, PrRecord | undefined>;
  week: number;
  todayIdx: number;
  /** Hoje ainda tem treino principal por fazer. */
  todayPending: boolean;
}): WeeklySummary {
  const { program, startDate, sessions, flags, meals, prs, week: w, todayIdx, todayPending } = opts;
  const days = [...Array(7)].map((_, d) => w * 7 + d);
  const mains = days.filter((i) => {
    const c = codeAt(program, i);
    return c && c !== "EX";
  });
  const dates = days.map((i) => dateOfIndex(startDate, i));
  // Feitos nesta semana do calendário, mesmo que sejam treinos de outra semana do bloco.
  const trained = Object.entries(sessions)
    .map(([k, s]) => ({ i: Number(k), s }))
    .filter((x) => codeAt(program, x.i) && x.s?.doneOn && dates.includes(x.s.doneOn));
  const done = trained.filter((x) => codeAt(program, x.i) !== "EX");
  // Quem entrou no meio da semana não deve os treinos de antes da entrada.
  const before = beforeJoining(program, sessions, startDate);
  const undone = mains
    .filter((i) => i < todayIdx && !sessions[i]?.doneOn)
    .map((i) => ({ i, name: program.templates[codeAt(program, i)!].name }));
  const missed = undone.slice(0, Math.max(0, undone.length - before));
  const feels = { easy: 0, right: 0, brutal: 0 };
  for (const { s } of trained) if (s?.feel) feels[s.feel]++;
  const sv = dates.map((d) => flags.soreness[d]).filter((v): v is number => v != null);
  return {
    week: w,
    mainsTotal: Math.max(mains.length - (w === 0 ? before : 0), done.length),
    mainsDone: done.length,
    missed,
    todayPending,
    extraDone: trained.length > done.length,
    feels,
    sorenessAvg: sv.length ? sv.reduce((a, b) => a + b, 0) / sv.length : null,
    sleepNights: dates.filter((d) => flags.sleep[d]).length,
    proteinDays: dates.filter((d) => proteinHit(program, !!flags.protein[d], meals[d])).length,
    painSessions: trained.filter((x) => x.s?.pain).length,
    prs: Object.values(prs).filter((p) => {
      if (!p?.d) return false;
      const x = dayIndex(startDate, p.d);
      return x >= w * 7 && x < w * 7 + 7;
    }).length,
  };
}

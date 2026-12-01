// Resumo da semana em números para o diário de domingo (substitui o coachReply do legado).
import { codeAt, dateOfIndex } from "./program/calendar";
import type { Program } from "./program/schema";
import { proteinHit } from "./nutrition";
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
}): WeeklySummary {
  const { program, startDate, sessions, flags, meals, prs, week: w, todayIdx } = opts;
  const days = [...Array(7)].map((_, d) => w * 7 + d);
  const mains = days.filter((i) => {
    const c = codeAt(program, i);
    return c && c !== "EX";
  });
  const done = mains.filter((i) => sessions[i]?.doneOn);
  const missed = mains
    .filter((i) => i < todayIdx && !sessions[i]?.doneOn)
    .map((i) => ({ i, name: program.templates[codeAt(program, i)!].name }));
  const ex = days.find((i) => codeAt(program, i) === "EX");
  const feels = { easy: 0, right: 0, brutal: 0 };
  for (const i of days) {
    const f = sessions[i]?.feel;
    if (f) feels[f]++;
  }
  const dates = days.map((i) => dateOfIndex(startDate, i));
  const sv = dates.map((d) => flags.soreness[d]).filter((v): v is number => v != null);
  return {
    week: w,
    mainsTotal: mains.length,
    mainsDone: done.length,
    missed,
    todayPending: mains.includes(todayIdx) && !sessions[todayIdx]?.doneOn,
    extraDone: ex != null && !!sessions[ex]?.doneOn,
    feels,
    sorenessAvg: sv.length ? sv.reduce((a, b) => a + b, 0) / sv.length : null,
    sleepNights: dates.filter((d) => flags.sleep[d]).length,
    proteinDays: dates.filter((d) => proteinHit(program, !!flags.protein[d], meals[d])).length,
    painSessions: days.filter((i) => sessions[i]?.pain).length,
    prs: Object.values(prs).filter((p) => {
      if (!p?.d) return false;
      const x = dayIndex(startDate, p.d);
      return x >= w * 7 && x < w * 7 + 7;
    }).length,
  };
}

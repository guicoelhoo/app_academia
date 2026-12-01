"use client";
// Junta programa + registros + "hoje" e expõe o que as telas usam em comum.
import { useMemo } from "react";
import { useReadyAccount } from "@/lib/session/AccountContext";
import { dayIndex, dateOfIndex } from "@/domain/program/calendar";
import { activeIndex, streak } from "@/domain/training";
import { todayISO } from "@/lib/today";
import { useLogs } from "./logs";

export function useTraining() {
  const account = useReadyAccount();
  const logs = useLogs();
  const today = todayISO();

  return useMemo(() => {
    if (!account || !logs.ready) return null;
    const program = account.program.data;
    const start = logs.startDate || program.startDate;
    const todayIdx = dayIndex(start, today);
    return {
      profile: account.profile,
      program,
      logs,
      today,
      start,
      todayIdx,
      activeIdx: activeIndex(todayIdx, today, logs.makeup),
      streak: streak(program, logs.sessions, todayIdx),
      dateOf: (i: number) => dateOfIndex(start, i),
      idxOf: (iso: string) => dayIndex(start, iso),
    };
  }, [account, logs, today]);
}

export type Training = NonNullable<ReturnType<typeof useTraining>>;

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

  return useMemo(() => {
    if (!account || !logs.ready) return null;
    // A data só é lida aqui, já no navegador: na pré-renderização a conta ainda é null.
    const today = todayISO();
    const program = account.program.data;
    const start = logs.startDate || program.startDate;
    const todayIdx = dayIndex(start, today);
    return {
      profile: account.profile,
      programId: account.program.id,
      patchProfile: account.patchProfile,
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
  }, [account, logs]);
}

export type Training = NonNullable<ReturnType<typeof useTraining>>;

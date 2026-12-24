"use client";
// Junta programa + registros + "hoje" e expõe o que as telas usam em comum.
import { useMemo } from "react";
import { useReadyAccount } from "@/lib/session/AccountContext";
import { dayIndex, dateOfIndex } from "@/domain/program/calendar";
import { buildSchedule, streak } from "@/domain/schedule";
import { sortLeftOpen } from "@/domain/timing";
import { nowMs, todayISO } from "@/lib/today";
import { useLogs, type LogState } from "./logs";

export function useTraining() {
  const account = useReadyAccount();
  const stored = useLogs();

  return useMemo(() => {
    if (!account || !stored.ready) return null;
    // A data só é lida aqui, já no navegador: na pré-renderização a conta ainda é null.
    const today = todayISO();
    const program = account.program.data;
    const { open: leftOpen, sessions } = sortLeftOpen(program, stored.sessions, today, nowMs());
    const logs: LogState = { ...stored, sessions };
    const start = logs.startDate || program.startDate;
    const schedule = buildSchedule({
      program,
      sessions: logs.sessions,
      start,
      today,
      makeup: logs.makeup,
    });
    return {
      profile: account.profile,
      programId: account.program.id,
      patchProfile: account.patchProfile,
      program,
      logs,
      today,
      start,
      schedule,
      /** Treinos de outro dia com séries feitas e não concluídos, do mais recente ao mais antigo. */
      leftOpen,
      /** Dia do calendário do bloco (para datas e mobilidade); o treino do dia é activeIdx. */
      todayIdx: dayIndex(start, today),
      /** Treino de hoje, feito ou a fazer; -1 em dia sem treino. */
      activeIdx: schedule.today ?? -1,
      /** Semana do bloco em que a pessoa está (0..3), pelo que falta fazer. */
      week: schedule.week,
      streak: streak(program, start, today, schedule, logs.sessions),
      /** Data de um treino: a do dia em que foi feito ou a prevista na fila. */
      dateOf: (i: number) => schedule.dateOf(i) ?? dateOfIndex(start, i),
      idxOf: (iso: string) => dayIndex(start, iso),
    };
  }, [account, stored]);
}

export type Training = NonNullable<ReturnType<typeof useTraining>>;

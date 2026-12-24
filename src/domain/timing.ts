// O relógio do treino: quando começou, quanto durou e o que fazer com o treino que ficou aberto.
//
// O tempo conta da primeira marcação até "Concluir treino". Quem marca algo e sai sem concluir
// deixa o treino aberto: passado o limite e virado o dia, ele não está mais em andamento.
import { isoOf, parseISO } from "./dates";
import { codeAt } from "./program/calendar";
import type { Program } from "./program/schema";
import { progressOf } from "./training";
import type { SessionLog, Sessions } from "./types";

/** Nenhum treino do app passa disso. Mais que isso é relógio esquecido. */
export const MAX_MIN = 240;
const MAX_MS = MAX_MIN * 60_000;

type Clocked = Pick<SessionLog, "startedAt" | "finishedAt" | "doneOn">;

/** Dia (no fuso do aparelho) em que o treino começou. */
export const startDay = (s: Clocked | undefined) =>
  s?.startedAt ? isoOf(new Date(s.startedAt)) : null;

/** Segundos em andamento; null se não começou, já terminou ou o relógio foi esquecido. */
export function elapsedSec(s: Clocked, now: number): number | null {
  if (!s.startedAt || s.doneOn) return null;
  const ms = Math.max(0, now - s.startedAt);
  return ms > MAX_MS ? null : Math.floor(ms / 1000);
}

/**
 * Duração em minutos; null sem os dois horários ou se eles não descrevem um treino: menos de um
 * minuto (concluído sem marcar nada) ou mais que o limite.
 */
export function durationMin(s: Clocked | undefined): number | null {
  if (!s?.startedAt || !s.finishedAt) return null;
  const min = Math.round((s.finishedAt - s.startedAt) / 60_000);
  return min > 0 && min <= MAX_MIN ? min : null;
}

/** Início depois de uma marcação: desmarcar tudo zera; relógio esquecido recomeça agora. */
export function startAfter(s: SessionLog, checked: SessionLog["checked"], now: number) {
  if (!Object.keys(checked).length) return null;
  return s.startedAt && now - s.startedAt <= MAX_MS ? s.startedAt : now;
}

/** Começou num dia anterior e nunca foi concluído. Virar a meia-noite treinando não conta. */
export const isLeftOpen = (s: Clocked | undefined, today: string, now: number) =>
  !!s?.startedAt && !s.doneOn && startDay(s)! < today && now - s.startedAt > MAX_MS;

/**
 * Separa os treinos deixados abertos. Com séries feitas, a pessoa decide (`open`, o mais recente
 * primeiro). Sem nenhuma, foi só uma olhada: as marcas soltas somem e o treino volta a zero.
 */
export function sortLeftOpen(program: Program, sessions: Sessions, today: string, now: number) {
  const open: number[] = [];
  let out = sessions;
  for (const [k, s] of Object.entries(sessions)) {
    const i = Number(k);
    if (!s || !codeAt(program, i) || !isLeftOpen(s, today, now)) continue;
    if (progressOf(program, sessions, i).setsDone) open.push(i);
    else out = { ...out, [i]: { ...s, checked: {}, startedAt: null } };
  }
  open.sort((a, b) => sessions[b]!.startedAt! - sessions[a]!.startedAt!);
  return { open, sessions: out };
}

/** O que gravar ao concluir. O treino deixado aberto fica no dia em que foi feito, sem duração. */
export function finishPatch(s: SessionLog, today: string, now: number): Partial<SessionLog> {
  if (isLeftOpen(s, today, now)) return { doneOn: startDay(s), finishedAt: null };
  return { doneOn: today, finishedAt: now, startedAt: s.startedAt ?? now };
}

/** Início de um treino registrado depois: meio-dia daquele dia, já que a hora não é conhecida. */
export const noonOf = (day: string) => parseISO(day).getTime();

/** O que gravar ao concluir um treino registrado num dia passado: sem duração. */
export const finishPastPatch = (day: string): Partial<SessionLog> => ({
  doneOn: day,
  startedAt: noonOf(day),
  finishedAt: null,
});

/**
 * Concluído num dia, mas começado em outro bem antes (o treino ficou aberto e foi finalizado
 * depois): o dia em que começou, para oferecer a correção.
 */
export function realDay(s: Clocked | undefined): string | null {
  if (!s?.doneOn || !s.startedAt || !s.finishedAt) return null;
  const day = startDay(s)!;
  return day < s.doneOn && s.finishedAt - s.startedAt > MAX_MS ? day : null;
}

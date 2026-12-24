// Agenda do bloco em fila: que treino cai em cada data, a partir do que já foi feito.
//
// Cada treino do bloco tem um número fixo (0..27, "slot"), que é a chave dos registros e diz a
// semana dele (séries, RPE). A data NÃO é fixa:
//   * feito      → o dia em que a pessoa treinou (doneOn);
//   * pendente   → na ordem do bloco, no próximo dia de treino livre, nunca antes da data original.
// Faltar empurra a fila: a semana 3 só vem depois da 2, e o bloco termina mais tarde. O Extra é
// bônus: ele só existe na data original; se a fila atrasou, o dia dele vira dia de recuperar.
//
// Quem cria a conta no meio da semana começa num bloco que abriu na segunda (`joinedDate`). A fila
// anda igual, mas os treinos de antes da entrada não são falta nem "ficaram para trás".
import { addDays } from "./dates";
import { BLOCK_DAYS, codeAt, dateOfIndex, dayIndex, weekOf } from "./program/calendar";
import type { Program } from "./program/schema";
import type { Makeup, Sessions } from "./types";

export type Schedule = {
  /** Treino de uma data (feito ou previsto), ou null. */
  slotOn: (iso: string) => number | null;
  /** Data de um treino (feita ou prevista); null para o Extra que ficou de fora. */
  dateOf: (slot: number) => string | null;
  /** Treino de hoje (feito ou a fazer), ou null em dia sem treino. */
  today: number | null;
  trainedToday: boolean;
  /** Treinos por fazer que têm data, em ordem. */
  pending: number[];
  /** Principais que ficaram para trás por falta, começando pelo próximo da fila. */
  overdue: number[];
  /** Semana do bloco (0..3) em que a pessoa está, pelo que falta fazer. */
  week: number;
  /** Última data do bloco. */
  end: string;
  finished: boolean;
  /** Dia de treino que passou sem treino. */
  missedOn: (iso: string) => boolean;
};

const isMain = (program: Program, i: number) => {
  const c = codeAt(program, i);
  return !!c && c !== "EX";
};
/** Treino do padrão semanal nessa data, mesmo depois do 28º dia (o bloco pode passar disso). */
const patternOn = (program: Program, start: string, iso: string) => {
  const i = dayIndex(start, iso);
  return i < 0 ? null : program.weekPattern[i % 7];
};

/**
 * Principais que já tinham passado quando a pessoa entrou no bloco: não são falta. O dia da entrada
 * também não conta se ela não treinou nele, porque pode ter criado a conta à noite.
 */
export function beforeJoining(program: Program, sessions: Sessions, start: string): number {
  const joined = program.joinedDate;
  if (!joined) return 0;
  const trained = Object.values(sessions).some((s) => s?.doneOn === joined);
  return [...Array(BLOCK_DAYS).keys()].filter((i) => {
    const d = dateOfIndex(start, i);
    return isMain(program, i) && (d < joined || (d === joined && !trained));
  }).length;
}

export function buildSchedule(opts: {
  program: Program;
  sessions: Sessions;
  start: string;
  today: string;
  makeup: Makeup;
}): Schedule {
  const { program, sessions, start, today, makeup } = opts;
  const dates = new Map<number, string>();
  const byDate = new Map<string, number>();
  let queue: number[] = [];

  for (let i = 0; i < BLOCK_DAYS; i++) {
    if (!codeAt(program, i)) continue;
    const s = sessions[i];
    if (!s?.doneOn) {
      queue.push(i);
      continue;
    }
    dates.set(i, s.doneOn);
    const other = byDate.get(s.doneOn);
    // Dois no mesmo dia (registros antigos): a data mostra o que terminou por último.
    if (other == null || (s.finishedAt ?? 0) >= (sessions[other]?.finishedAt ?? 0))
      byDate.set(s.doneOn, i);
  }

  const trainedToday = byDate.has(today);
  let cursor = today < start ? start : today;
  if (trainedToday) cursor = addDays(today, 1);
  else if (makeup?.date === today && today >= start && queue.includes(makeup.idx)) {
    // Treino escolhido à mão para hoje; a fila segue amanhã.
    dates.set(makeup.idx, today);
    byDate.set(today, makeup.idx);
    queue = queue.filter((i) => i !== makeup.idx);
    cursor = addDays(today, 1);
  }

  // Sem principais por fazer, o bloco acabou: um Extra que sobrou (bônus) não o segura.
  if (!queue.some((i) => isMain(program, i))) queue = [];
  for (const i of queue) {
    const original = dateOfIndex(start, i);
    let d = original > cursor ? original : cursor;
    if (!isMain(program, i)) {
      if (d !== original) continue; // Extra atrasado: fica de fora
    } else while (!patternOn(program, start, d)) d = addDays(d, 1);
    dates.set(i, d);
    byDate.set(d, i);
    cursor = addDays(d, 1);
  }

  const pending = [...dates.keys()].filter((i) => !sessions[i]?.doneOn);
  pending.sort((a, b) => dates.get(a)!.localeCompare(dates.get(b)!));
  const behind = [...Array(BLOCK_DAYS).keys()].filter(
    (i) => isMain(program, i) && !sessions[i]?.doneOn && dateOfIndex(start, i) < today,
  );
  const overdue = behind.slice(
    0,
    Math.max(0, behind.length - beforeJoining(program, sessions, start)),
  );
  const finished = !pending.length;
  const calendarWeek = Math.max(0, Math.min(3, weekOf(dayIndex(start, today))));
  return {
    slotOn: (iso) => byDate.get(iso) ?? null,
    dateOf: (i) => dates.get(i) ?? null,
    today: byDate.get(today) ?? null,
    trainedToday,
    pending,
    overdue,
    week: behind.length ? weekOf(behind[0]) : calendarWeek,
    end: [...dates.values()].reduce((a, b) => (b > a ? b : a), dateOfIndex(start, BLOCK_DAYS - 1)),
    finished,
    missedOn: (iso) => {
      if (iso >= today || byDate.has(iso) || finished) return false;
      if (program.joinedDate && iso <= program.joinedDate) return false;
      const i = dayIndex(start, iso);
      if (i < 0 || !isMain(program, i % 7)) return false;
      // O treino desse dia já tinha sido adiantado: não é falta.
      const early = sessions[i]?.doneOn;
      return !(early && early < iso);
    },
  };
}

/**
 * Treinos que dá para fazer hoje no lugar do previsto (ou num dia de descanso). Um treino por dia.
 * "week": os que faltam até a semana atual; se não falta nenhum, os da próxima.
 * "block": qualquer um que falta no bloco, incluindo o Extra.
 */
export function swapOptions(
  program: Program,
  sessions: Sessions,
  s: Schedule,
  started: boolean,
  scope: "week" | "block" = "week",
): number[] {
  if (!started || s.finished || s.trainedToday) return [];
  const left = [...Array(BLOCK_DAYS).keys()].filter(
    (i) => codeAt(program, i) && !sessions[i]?.doneOn && i !== s.today,
  );
  if (scope === "block") return left;
  // Extra de semana que já passou não volta para a lista.
  const now = left.filter((i) => weekOf(i) <= s.week && (isMain(program, i) || s.dateOf(i)));
  return now.length ? now : left.filter((i) => weekOf(i) === s.week + 1);
}

/**
 * Dia passado em que dá para registrar um treino que ficou sem marcar: dentro do bloco, a partir da
 * entrada da pessoa, e sem outro treino (um por dia).
 */
export function canRegisterOn(
  program: Program,
  start: string,
  today: string,
  s: Schedule,
  iso: string,
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || iso >= today || iso < start) return false;
  if (program.joinedDate && iso < program.joinedDate) return false;
  return s.slotOn(iso) == null && !(s.finished && iso > s.end);
}

/**
 * Treinos que podem ter sido feitos num dia passado: tudo que falta até a semana em que a pessoa
 * está, ou até a do próprio dia se ela for depois (a fila pode estar atrasada). Entram o Extra
 * atrasado e o previsto para hoje, para onde vai o que não foi marcado ontem. Se não falta nada, os
 * da semana seguinte.
 */
export function pastOptions(
  program: Program,
  start: string,
  sessions: Sessions,
  s: Schedule,
  iso: string,
): number[] {
  const week = Math.max(s.week, Math.min(3, weekOf(dayIndex(start, iso))));
  const left = [...Array(BLOCK_DAYS).keys()].filter(
    (i) => codeAt(program, i) && !sessions[i]?.doneOn,
  );
  const now = left.filter((i) => weekOf(i) <= week);
  return now.length ? now : left.filter((i) => weekOf(i) === week + 1);
}

/**
 * "n de N treinos" da semana do calendário que começa em `monday`: os feitos, os marcados e os dias
 * que passaram sem treino. Um treino em dia de folga repõe uma falta, em vez de somar outro.
 */
export function weekCount(
  program: Program,
  start: string,
  monday: string,
  s: Schedule,
  sessions: Sessions,
) {
  let done = 0,
    planned = 0,
    missed = 0,
    extra = 0;
  for (let n = 0; n < 7; n++) {
    const d = addDays(monday, n);
    const i = s.slotOn(d);
    if (i == null) {
      if (s.missedOn(d)) missed++;
      continue;
    }
    if (sessions[i]?.doneOn) done++;
    else planned++;
    const p = patternOn(program, start, d);
    if (isMain(program, i) && (!p || p === "EX")) extra++;
  }
  return { done, total: done + planned + Math.max(0, missed - extra) };
}

/**
 * Ofensiva: treinos seguidos sem faltar. Um treino em dia sem treino previsto compensa uma falta
 * anterior. Descanso, Extra e o dia de hoje ainda não feito não quebram.
 */
export function streak(
  program: Program,
  start: string,
  today: string,
  s: Schedule,
  sessions: Sessions,
) {
  let n = 0,
    credit = 0;
  for (let d = today; d >= start; d = addDays(d, -1)) {
    const i = s.slotOn(d);
    if (i != null && sessions[i]?.doneOn) {
      n++;
      const p = patternOn(program, start, d);
      if (!p || p === "EX") credit++;
    } else if (s.missedOn(d)) {
      if (!credit) break;
      credit--;
    }
  }
  return n;
}

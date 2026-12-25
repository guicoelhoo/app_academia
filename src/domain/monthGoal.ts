// Meta do mês em conjunto (aba Amigos): cada um tem a sua, em dias de treino, e a do grupo é a soma
// de quem participa. Quem conta os dias é o banco (função friend_month).
import { addDays, parseISO, programDow } from "./dates";
import type { Program } from "./program/schema";

export const GOAL_MAX = 31;

export type GoalRow = {
  user_id: string;
  name: string;
  username: string;
  goal: number;
  days: number;
  /** Dias treinados nesta semana, a partir de segunda. */
  week: string[];
  is_me: boolean;
};

const daysInMonth = (today: string) => {
  const d = parseISO(today);
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
};

/** Meta sugerida: os dias de treino da ficha (sem o Extra, que é opcional) num mês deste tamanho. */
export function suggestedGoal(weekPattern: Program["weekPattern"], today: string): number {
  const perWeek = weekPattern.filter((c) => c && c !== "EX").length;
  return Math.min(GOAL_MAX, Math.max(1, Math.round((perWeek * daysInMonth(today)) / 7)));
}

/** Soma do grupo. A barra para em 100%, mas os dias a mais continuam contando. */
export function groupGoal(rows: Pick<GoalRow, "goal" | "days">[]) {
  const goal = rows.reduce((n, r) => n + r.goal, 0);
  const days = rows.reduce((n, r) => n + r.days, 0);
  return {
    goal,
    days,
    left: Math.max(0, goal - days),
    pct: goal ? Math.min(100, (days / goal) * 100) : 0,
  };
}

/** Último dia do mês. */
export const monthEnd = (today: string) =>
  `${today.slice(0, 8)}${String(daysInMonth(today)).padStart(2, "0")}`;

/** Os sete dias da semana de hoje, de segunda a domingo. */
export function weekDays(today: string): string[] {
  const monday = addDays(today, -programDow(today));
  return Array.from({ length: 7 }, (_, n) => addDays(monday, n));
}

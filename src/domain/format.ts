// Formatação pt-BR (porte de fmt, fmtLong, nf, short, kg do legado).
import { parseISO } from "./dates";

const pad = (n: number) => String(n).padStart(2, "0");

/** Domingo a sábado (semana do calendário do app). */
export const DOW = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;
/** Segunda a domingo (índice do programa). */
export const DOW_P = [
  "segunda",
  "terça",
  "quarta",
  "quinta",
  "sexta",
  "sábado",
  "domingo",
] as const;
export const MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
] as const;

/** "6/12" */
export const fmt = (iso: string) => {
  const d = parseISO(iso);
  return `${d.getDate()}/${pad(d.getMonth() + 1)}`;
};

/** "6 de dez" */
export const fmtLong = (iso: string) => {
  const d = parseISO(iso);
  return `${d.getDate()} de ${MONTHS[d.getMonth()].slice(0, 3)}`;
};

/** Número com vírgula decimal, sem zeros sobrando. */
export const nf = (n: number, digits = 0) =>
  Number(n).toLocaleString("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: 0 });

/** 1234 → "1,2k"; 12345 → "12k". */
export const short = (n: number) =>
  n >= 10000 ? nf(n / 1000, 0) + "k" : n >= 1000 ? nf(n / 1000, 1) + "k" : nf(n);

export const kg = (n: number) => nf(n, 1) + " kg";

/** Converte o que foi digitado ("52,5", " 60 ") em número; vazio ou inválido vira null. */
export const parseNumber = (v: unknown): number | null => {
  const n = parseFloat(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

/** "10" → "10 reps"; "10 por lado" ou "15 min" ficam como estão. */
export const repsLabel = (r: string) => (/[a-zà-ú]/i.test(r) ? r : `${r} reps`);

/** "agora", "há 5 min", "há 3 h", "há 2 dias" e, depois de uma semana, a data. */
export function ago(iso: string, now: number): string {
  const at = new Date(iso);
  const min = Math.floor((now - at.getTime()) / 60_000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  if (min < 24 * 60) return `há ${Math.floor(min / 60)} h`;
  const days = Math.floor(min / (24 * 60));
  if (days < 7) return days === 1 ? "há 1 dia" : `há ${days} dias`;
  return `${at.getDate()}/${String(at.getMonth() + 1).padStart(2, "0")}`;
}

// Datas em ISO local (YYYY-MM-DD). Meio-dia evita erro de fuso e de horário de verão.
// Porte de isoOf/parseISO/addDays/diffDays do legacy/app.html.

const pad = (n: number) => String(n).padStart(2, "0");

export const isoOf = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseISO = (s: string): Date => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
};

export const addDays = (iso: string, n: number): string => {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return isoOf(d);
};

export const diffDays = (a: string, b: string): number =>
  Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 864e5);

/** Domingo da semana da data (semana do calendário do app: domingo a sábado). */
export const sundayOf = (iso: string): string => addDays(iso, -parseISO(iso).getDay());

/** Dia da semana no índice do programa: 0 = segunda … 6 = domingo. */
export const programDow = (iso: string): number => (parseISO(iso).getDay() + 6) % 7;

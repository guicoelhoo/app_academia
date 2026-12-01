// Registros do usuário no formato que o domínio usa (independente do banco e do IndexedDB).
// Espelham o LOG_STATE v2 do legado, com nomes legíveis.

export type Feel = "easy" | "right" | "brutal";

export type SessionLog = {
  /** Itens marcados: 'w0'.. aquecimento, '<exId>-<n>' séries, '<exId>-x<n>' extra esquerda, 'c0'.. desaquecimento, 'walk'/'m0'.. descanso. */
  checked: Record<string, boolean>;
  /** Carga por série, como digitada ("55", "52,5"). */
  weights: Record<string, string>;
  feel?: Feel | null;
  notes?: string | null;
  pain?: boolean;
  skipAck?: boolean;
  /** Data (ISO) em que o treino foi concluído. */
  doneOn?: string | null;
  startedAt?: number | null;
  finishedAt?: number | null;
};

/** Sessões indexadas pelo dia do bloco (0..27). */
export type Sessions = Record<number, SessionLog | undefined>;

export type MealsDay = {
  /** Refeição planejada marcada: índice da opção escolhida. */
  planned: Record<string, number | undefined>;
  extra: { n: string; kcal: number; p: number; c: number; g: number }[];
};

export type DailyFlags = {
  sleep: Record<string, boolean>;
  protein: Record<string, boolean>;
  soreness: Record<string, number>;
};

export type PrRecord = { w: number; r?: number | null; d: string; note?: string };

export type Makeup = { date: string; idx: number } | null;

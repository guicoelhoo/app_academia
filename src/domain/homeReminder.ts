// O único lembrete do Início: o que mais importa no dia. O resto mora na própria aba.

/** before: o bloco ainda não abriu. todo: treino por fazer hoje. over: bloco concluído. */
export type HomeState = "before" | "todo" | "done" | "rest" | "over";

export type HomeReminder =
  | { kind: "nextBlock" | "checkin" | "prep" | "guide" | "step" | "next" }
  | { kind: "weight" | "scan"; days: number }
  | { kind: "open"; slot: number };

/** Passado o segundo número, a pessoa já mostrou que não quer: para de insistir. */
export const WEIGHT_DAYS = [7, 30] as const;
export const SCAN_DAYS = [30, 60] as const;

const within = (days: number | null, [from, to]: readonly [number, number]) =>
  days != null && days >= from && days < to;

export function homeReminder(o: {
  state: HomeState;
  /** Nunca concluiu um treino no app. */
  first: boolean;
  /** O bloco acabou com o treino de hoje. */
  blockOver: boolean;
  /** Treino de outro dia com séries feitas e não concluído. */
  open: number | null;
  /** Domingo com check-in por fazer. */
  checkin: boolean;
  /** Falta algo da lista de antes do bloco. */
  prep: boolean;
  /** Há um primeiro passo por fazer (instalar, lembrete, amigo). */
  step: boolean;
  /** Dias desde a última vez; null se nunca. */
  weightDays: number | null;
  scanDays: number | null;
  /** Há um próximo treino para anunciar. */
  next: boolean;
}): HomeReminder | null {
  if (o.state === "done" && o.blockOver) return { kind: "nextBlock" };
  if (o.open != null) return { kind: "open", slot: o.open };
  if (o.state === "before" && o.prep) return { kind: "prep" };
  if (o.state === "todo" && o.first) return { kind: "guide" };
  if (o.checkin) return { kind: "checkin" };
  if (o.step) return { kind: "step" };
  // Treinou ou descansa: o que interessa é quando é o próximo.
  if ((o.state === "done" || o.state === "rest") && o.next) return { kind: "next" };
  if (o.state !== "before") {
    if (within(o.weightDays, WEIGHT_DAYS)) return { kind: "weight", days: o.weightDays! };
    if (within(o.scanDays, SCAN_DAYS)) return { kind: "scan", days: o.scanDays! };
  }
  return o.next ? { kind: "next" } : null;
}

// Primeiros passos no Início: o que falta para quem acabou de criar a conta.
import { diffDays } from "./dates";
import type { Program } from "./program/schema";
import { doneList } from "./training";
import type { Sessions } from "./types";

/** Guardados em `program_state.prep`, que sincroniza entre aparelhos (o iPhone separa o app do Safari). */
export const STEP_KEYS = { installed: "passo:instalado", hidden: "passo:escondido" } as const;
/** "Agora não" num passo: ele não volta. */
export const skipKey = (id: StepId) => `passo:pular:${id}`;

/** Depois disso os passos somem mesmo incompletos: já não é mais "primeiros passos". */
export const STEPS_DAYS = 21;

export type StepId = "treino" | "instalar" | "lembrete" | "amigo";
export type Step = { id: StepId; done: boolean };

/** done: já feito. ask: dá para fazer neste aparelho. none: não se aplica aqui (ex.: computador). */
export type StepState = "done" | "ask" | "none";

/**
 * Só para conta nova no primeiro bloco: contas antigas não têm `joinedDate`, e o bloco seguinte
 * sempre tem `startLoads`.
 */
export function showsFirstSteps(
  program: Program,
  prep: Record<string, boolean>,
  start: string,
  today: string,
): boolean {
  const joined = program.joinedDate;
  if (!joined || program.startLoads !== undefined || prep[STEP_KEYS.hidden]) return false;
  // Quem escolheu começar na outra segunda conta a partir dela.
  const from = joined > start ? joined : start;
  return diffDays(from, today) < STEPS_DAYS;
}

/** Passos que valem neste aparelho, na ordem; vazio quando todos já foram feitos. */
export function firstSteps(opts: {
  program: Program;
  sessions: Sessions;
  prep: Record<string, boolean>;
  install: StepState;
  reminder: StepState;
  friend: boolean;
}): Step[] {
  const { program, sessions, prep, install, reminder, friend } = opts;
  const all: { id: StepId; state: StepState }[] = [
    { id: "treino", state: doneList(program, sessions).length ? "done" : "ask" },
    { id: "instalar", state: prep[STEP_KEYS.installed] ? "done" : install },
    { id: "lembrete", state: reminder },
    { id: "amigo", state: friend ? "done" : "ask" },
  ];
  const steps = all
    .filter((x) => x.state !== "none")
    .map((x) => ({ id: x.id, done: x.state === "done" }));
  return steps.every((x) => x.done) ? [] : steps;
}

/** O passo a lembrar agora. O treino fica de fora: ele já é o botão principal do Início. */
export const nextStep = (steps: Step[], prep: Record<string, boolean>): StepId | null =>
  steps.find((s) => s.id !== "treino" && !s.done && !prep[skipKey(s.id)])?.id ?? null;

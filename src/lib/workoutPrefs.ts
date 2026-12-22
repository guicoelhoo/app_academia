// Preferências do treino neste aparelho (Perfil → Configurações): som no fim do descanso, tela
// acesa, a barra de cada exercício e as anilhas que a academia tem.
import { PLATES } from "@/domain/loads";

const KEY = "brasa:treino";
export type WorkoutPrefs = {
  sound: boolean;
  awake: boolean;
  /** Peso da barra por exercício (id do programa ou chave da biblioteca). */
  bars: Record<string, number>;
  plates: number[];
};
const DEFAULT: WorkoutPrefs = { sound: true, awake: true, bars: {}, plates: [...PLATES] };

export function getWorkoutPrefs(): WorkoutPrefs {
  try {
    return { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return DEFAULT;
  }
}

export function setWorkoutPrefs(patch: Partial<WorkoutPrefs>): WorkoutPrefs {
  const next = { ...getWorkoutPrefs(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  return next;
}

/** Barra usada no exercício: a escolhida ou a mais comum para ele. */
export const barFor = (prefs: WorkoutPrefs, id: string, name: string) =>
  prefs.bars[id] ?? (/barra w/i.test(name) ? 10 : 20);

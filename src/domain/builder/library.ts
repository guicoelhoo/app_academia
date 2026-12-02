// Biblioteca de exercícios do montador de treino (pública, sem dado pessoal).
// Grupo muscular e ícone seguem o schema do programa. "pr" marca os compostos que viram recorde
// automático. "uni": feito um lado de cada vez (as repetições aparecem "por lado").
import type { Exercise } from "../program/schema";

export type Equip = "barra" | "halter" | "polia" | "máquina" | "peso do corpo" | "cardio";
export type LibExercise = {
  key: string;
  name: string;
  g: Exercise["g"];
  ico: Exercise["ico"];
  equip: Equip;
  /** Composto (base do treino): entra como principal e descansa mais. */
  compound?: boolean;
  uni?: boolean;
  cardio?: boolean;
  pr?: { key: string; name: string };
};

type Row = [key: string, name: string, g: Exercise["g"], equip: Equip, flags?: string];
const ICON: Record<Equip, Exercise["ico"]> = {
  barra: "barbell",
  halter: "dumbbell",
  polia: "cable",
  máquina: "machine",
  "peso do corpo": "body",
  cardio: "cardio",
};
// Recordes acompanhados (só compostos clássicos; a chave é estável entre programas).
const PR: Record<string, { key: string; name: string }> = {
  "agachamento-livre": { key: "squat", name: "Agachamento livre" },
  "supino-reto-barra": { key: "bench", name: "Supino reto" },
  "desenvolvimento-halter": { key: "ohp", name: "Desenvolvimento" },
  "elevacao-pelvica": { key: "hipthrust", name: "Elevação pélvica" },
  "puxada-aberta": { key: "pulldown", name: "Puxada frente" },
  "stiff-halter": { key: "rdl", name: "Stiff" },
  "levantamento-terra": { key: "deadlift", name: "Levantamento terra" },
};

// flags: c = composto, u = unilateral
const ROWS: Row[] = [
  // Peito
  ["supino-reto-barra", "Supino reto com barra", "Peito", "barra", "c"],
  ["supino-reto-halter", "Supino reto com halteres", "Peito", "halter", "c"],
  ["supino-inclinado-barra", "Supino inclinado com barra", "Peito", "barra", "c"],
  ["supino-inclinado-halter", "Supino inclinado com halteres", "Peito", "halter", "c"],
  ["supino-declinado", "Supino declinado", "Peito", "barra", "c"],
  ["supino-maquina", "Supino na máquina", "Peito", "máquina", "c"],
  ["crucifixo-halter", "Crucifixo com halteres", "Peito", "halter"],
  ["crucifixo-inclinado", "Crucifixo inclinado", "Peito", "halter"],
  ["peck-deck", "Peck deck", "Peito", "máquina"],
  ["crossover", "Crossover na polia", "Peito", "polia"],
  ["crossover-baixo", "Crossover de baixo para cima", "Peito", "polia"],
  ["flexao", "Flexão de braço", "Peito", "peso do corpo", "c"],
  ["paralelas-peito", "Paralelas (peito)", "Peito", "peso do corpo", "c"],
  // Costas
  ["puxada-aberta", "Puxada frente aberta", "Costas", "polia", "c"],
  ["puxada-fechada", "Puxada frente fechada (triângulo)", "Costas", "polia", "c"],
  ["puxada-supinada", "Puxada supinada", "Costas", "polia", "c"],
  ["barra-fixa", "Barra fixa", "Costas", "peso do corpo", "c"],
  ["remada-curvada", "Remada curvada com barra", "Costas", "barra", "c"],
  ["remada-baixa", "Remada baixa sentada na polia", "Costas", "polia", "c"],
  ["remada-unilateral", "Remada unilateral com halter", "Costas", "halter", "cu"],
  ["remada-cavalinho", "Remada cavalinho (T-bar)", "Costas", "barra", "c"],
  ["remada-maquina", "Remada na máquina", "Costas", "máquina", "c"],
  ["remada-serrote", "Remada serrote", "Costas", "halter", "u"],
  ["pulldown-braco-reto", "Pulldown com braço reto", "Costas", "polia"],
  ["pullover", "Pullover com halter", "Costas", "halter"],
  ["face-pull", "Face pull", "Ombros", "polia"],
  // Lombar
  ["levantamento-terra", "Levantamento terra", "Lombar", "barra", "c"],
  ["hiperextensao", "Hiperextensão lombar", "Lombar", "peso do corpo"],
  ["good-morning", "Good morning", "Lombar", "barra"],
  // Ombros
  ["desenvolvimento-halter", "Desenvolvimento com halteres", "Ombros", "halter", "c"],
  ["desenvolvimento-barra", "Desenvolvimento com barra", "Ombros", "barra", "c"],
  ["desenvolvimento-maquina", "Desenvolvimento na máquina", "Ombros", "máquina", "c"],
  ["arnold", "Desenvolvimento Arnold", "Ombros", "halter", "c"],
  ["elevacao-lateral", "Elevação lateral com halteres", "Ombros", "halter"],
  ["elevacao-lateral-polia", "Elevação lateral na polia", "Ombros", "polia", "u"],
  ["elevacao-frontal", "Elevação frontal", "Ombros", "halter"],
  ["crucifixo-invertido", "Crucifixo invertido", "Ombros", "halter"],
  ["peck-deck-invertido", "Peck deck invertido", "Ombros", "máquina"],
  ["remada-alta", "Remada alta", "Ombros", "barra"],
  ["encolhimento", "Encolhimento com halteres", "Ombros", "halter"],
  // Bíceps
  ["rosca-direta", "Rosca direta com barra", "Bíceps", "barra"],
  ["rosca-alternada", "Rosca alternada com halteres", "Bíceps", "halter", "u"],
  ["rosca-martelo", "Rosca martelo", "Bíceps", "halter"],
  ["rosca-scott", "Rosca Scott", "Bíceps", "máquina"],
  ["rosca-polia", "Rosca na polia", "Bíceps", "polia"],
  ["rosca-concentrada", "Rosca concentrada", "Bíceps", "halter", "u"],
  ["rosca-inclinada", "Rosca no banco inclinado", "Bíceps", "halter"],
  ["rosca-w", "Rosca com barra W", "Bíceps", "barra"],
  // Tríceps
  ["triceps-corda", "Tríceps na corda", "Tríceps", "polia"],
  ["triceps-barra-polia", "Tríceps na polia com barra", "Tríceps", "polia"],
  ["triceps-frances", "Tríceps francês", "Tríceps", "halter"],
  ["triceps-frances-polia", "Tríceps francês na polia", "Tríceps", "polia"],
  ["triceps-testa", "Tríceps testa", "Tríceps", "barra"],
  ["triceps-coice", "Tríceps coice", "Tríceps", "halter", "u"],
  ["mergulho-banco", "Mergulho no banco", "Tríceps", "peso do corpo"],
  ["supino-fechado", "Supino fechado", "Tríceps", "barra", "c"],
  // Quadríceps
  ["agachamento-livre", "Agachamento livre", "Quadríceps", "barra", "c"],
  ["agachamento-smith", "Agachamento no Smith", "Quadríceps", "máquina", "c"],
  ["agachamento-hack", "Agachamento hack", "Quadríceps", "máquina", "c"],
  ["agachamento-goblet", "Agachamento goblet", "Quadríceps", "halter", "c"],
  ["agachamento-frontal", "Agachamento frontal", "Quadríceps", "barra", "c"],
  ["leg-press", "Leg press 45°", "Quadríceps", "máquina", "c"],
  ["leg-press-horizontal", "Leg press horizontal", "Quadríceps", "máquina", "c"],
  ["cadeira-extensora", "Cadeira extensora", "Quadríceps", "máquina"],
  ["afundo", "Afundo com halteres", "Quadríceps", "halter", "u"],
  ["passada", "Passada (avanço caminhando)", "Quadríceps", "halter", "u"],
  ["bulgaro", "Agachamento búlgaro", "Glúteo", "halter", "cu"],
  ["step-up", "Step up com halteres", "Glúteo", "halter", "u"],
  ["sissy", "Sissy squat", "Quadríceps", "peso do corpo"],
  ["cadeira-adutora", "Cadeira adutora", "Quadríceps", "máquina"],
  // Posterior
  ["stiff-halter", "Stiff com halteres", "Posterior", "halter", "c"],
  ["stiff-barra", "Stiff com barra", "Posterior", "barra", "c"],
  ["romeno-halter", "Levantamento romeno com halteres", "Posterior", "halter", "c"],
  ["mesa-flexora", "Mesa flexora", "Posterior", "máquina"],
  ["cadeira-flexora", "Cadeira flexora", "Posterior", "máquina"],
  ["flexora-em-pe", "Flexora em pé", "Posterior", "máquina", "u"],
  ["nordico", "Flexão nórdica", "Posterior", "peso do corpo"],
  // Glúteo
  ["elevacao-pelvica", "Elevação pélvica", "Glúteo", "barra", "c"],
  ["elevacao-pelvica-maquina", "Elevação pélvica na máquina", "Glúteo", "máquina", "c"],
  ["ponte-gluteo", "Ponte de glúteo", "Glúteo", "peso do corpo"],
  ["abdutora", "Cadeira abdutora", "Glúteo", "máquina"],
  ["abdutora-inclinada", "Cadeira abdutora inclinada", "Glúteo", "máquina"],
  ["coice-polia", "Coice na polia", "Glúteo", "polia", "u"],
  ["abducao-polia", "Abdução de quadril na polia", "Glúteo", "polia", "u"],
  ["gluteo-4-apoios", "Glúteo em 4 apoios", "Glúteo", "peso do corpo", "u"],
  ["agachamento-sumo", "Agachamento sumô", "Glúteo", "halter", "c"],
  ["kickback-maquina", "Glúteo na máquina (kickback)", "Glúteo", "máquina", "u"],
  ["extensao-quadril", "Extensão de quadril na polia", "Glúteo", "polia", "u"],
  // Panturrilha
  ["panturrilha-pe", "Panturrilha em pé", "Panturrilha", "máquina"],
  ["panturrilha-sentado", "Panturrilha sentado", "Panturrilha", "máquina"],
  ["panturrilha-leg", "Panturrilha no leg press", "Panturrilha", "máquina"],
  ["panturrilha-unilateral", "Panturrilha unilateral", "Panturrilha", "halter", "u"],
  // Abdômen
  ["prancha", "Prancha", "Abdômen", "peso do corpo"],
  ["prancha-lateral", "Prancha lateral", "Abdômen", "peso do corpo", "u"],
  ["abdominal-crunch", "Abdominal crunch", "Abdômen", "peso do corpo"],
  ["abdominal-polia", "Abdominal na polia (crunch)", "Abdômen", "polia"],
  ["elevacao-pernas", "Elevação de pernas", "Abdômen", "peso do corpo"],
  ["dead-bug", "Dead bug", "Abdômen", "peso do corpo"],
  ["pallof", "Pallof press", "Abdômen", "polia", "u"],
  ["abdominal-infra", "Abdominal infra", "Abdômen", "peso do corpo"],
  ["roda-abdominal", "Roda abdominal", "Abdômen", "peso do corpo"],
  ["russian-twist", "Rotação russa", "Abdômen", "peso do corpo"],
  // Cardio
  ["esteira-inclinada", "Esteira inclinada", "Cardio", "cardio"],
  ["esteira", "Corrida na esteira", "Cardio", "cardio"],
  ["bike", "Bicicleta ergométrica", "Cardio", "cardio"],
  ["escada", "Escada (simulador)", "Cardio", "cardio"],
  ["eliptico", "Elíptico", "Cardio", "cardio"],
  ["remo", "Remo ergômetro", "Cardio", "cardio"],
];

export const LIBRARY: LibExercise[] = ROWS.map(([key, name, g, equip, flags = ""]) => ({
  key,
  name,
  g,
  ico: ICON[equip],
  equip,
  ...(flags.includes("c") ? { compound: true } : {}),
  ...(flags.includes("u") ? { uni: true } : {}),
  ...(equip === "cardio" ? { cardio: true } : {}),
  ...(PR[key] ? { pr: PR[key] } : {}),
}));

export const LIB = Object.fromEntries(LIBRARY.map((e) => [e.key, e])) as Record<
  string,
  LibExercise
>;

/** Busca sem acento e sem diferenciar maiúsculas, pelo nome ou pelo grupo. */
export function searchLibrary(q: string, list: LibExercise[] = LIBRARY): LibExercise[] {
  // Tira os acentos (marcas combinantes U+0300 a U+036F depois do NFD).
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  return list.filter((e) => {
    const hay = norm(`${e.name} ${e.g} ${e.equip}`);
    return words.every((w) => hay.includes(w));
  });
}

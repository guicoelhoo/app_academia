// Qual desenho e qual vídeo mostram cada exercício, em public/exercicios:
//   <id>.webp        desenho do acervo do Everkinetic (scripts/ilustracoes.mts)
//   video/<id>.mp4   vídeo de Goulart no wger.de, com capa .webp (scripts/videos.mts)
// O modelo 3D, que aparece primeiro, está em ./models3d.
// Só entra quando mostra o mesmo movimento no mesmo tipo de aparelho: imagem errada ensina errado.
// Sem par, o app mostra o músculo.
import { type Body, MODEL, MODEL_BY_NAME, modelPoster } from "./models3d";
import { LIB, LIBRARY } from "./builder/library";
import { howTo, muscleGroups } from "./howTo";
import type { Program } from "./program/schema";

/** Chave da biblioteca → número no acervo. */
const BY_KEY: Record<string, string> = {
  // Peito
  "supino-reto-barra": "0042",
  "supino-reto-halter": "0055",
  "supino-inclinado-barra": "0043",
  "supino-inclinado-halter": "0061",
  "supino-declinado": "0051",
  "supino-maquina": "0066",
  "crucifixo-halter": "0056",
  "crucifixo-inclinado": "0062",
  "peck-deck": "0047",
  crossover: "0048",
  flexao: "0077",
  "paralelas-peito": "0054",
  // Costas e lombar
  "puxada-aberta": "0097",
  "puxada-fechada": "0096",
  "puxada-supinada": "0095",
  "barra-fixa": "0087",
  "remada-curvada": "0028",
  "remada-baixa": "0025",
  "remada-unilateral": "0024",
  "remada-serrote": "0024",
  "remada-cavalinho": "0029",
  "pulldown-braco-reto": "0092",
  pullover: "0079",
  "levantamento-terra": "0099",
  hiperextensao: "0103",
  "good-morning": "0101",
  // Ombros
  "desenvolvimento-halter": "0012",
  "desenvolvimento-barra": "0011",
  "desenvolvimento-maquina": "0003",
  arnold: "0006",
  "elevacao-lateral": "0018",
  "elevacao-frontal": "0033",
  "crucifixo-invertido": "0032",
  "remada-alta": "0014",
  encolhimento: "0005",
  // Bíceps
  "rosca-direta": "0211",
  "rosca-alternada": "0223",
  "rosca-martelo": "0227",
  "rosca-scott": "0236",
  "rosca-polia": "0212",
  "rosca-concentrada": "0220",
  "rosca-inclinada": "0214",
  "rosca-w": "0226",
  // Tríceps
  "triceps-corda": "0206",
  "triceps-barra-polia": "0205",
  "triceps-frances": "0198",
  "triceps-testa": "0183",
  "triceps-coice": "0204",
  "mergulho-banco": "0162",
  "supino-fechado": "0049",
  // Pernas e glúteo
  "agachamento-livre": "0122",
  "agachamento-smith": "0124",
  "agachamento-hack": "0123",
  "agachamento-frontal": "0138",
  "agachamento-sumo": "0152",
  "leg-press": "0127",
  "cadeira-extensora": "0142",
  afundo: "0115",
  passada: "0121",
  "step-up": "0137",
  sissy: "0158",
  "cadeira-adutora": "0157",
  abdutora: "0156",
  "stiff-halter": "0107",
  "romeno-halter": "0107",
  "stiff-barra": "0118",
  "mesa-flexora": "0117",
  "cadeira-flexora": "0119",
  "flexora-em-pe": "0120",
  "ponte-gluteo": "0109",
  "coice-polia": "0112",
  "panturrilha-pe": "0282",
  "panturrilha-sentado": "0279",
  "panturrilha-leg": "0273",
  // Abdômen
  "prancha-lateral": "0113",
  "abdominal-crunch": "0291",
  "elevacao-pernas": "0021",
  "abdominal-infra": "0287",
};

/** Chave da biblioteca → número do vídeo no wger. */
const VIDEO: Record<string, string> = {
  "supino-reto-barra": "83",
  "supino-reto-halter": "197",
  "supino-inclinado-barra": "193",
  "supino-inclinado-halter": "200",
  "supino-maquina": "87",
  "crucifixo-halter": "85",
  crossover: "126",
  "crossover-baixo": "90",
  "paralelas-peito": "64",
  "puxada-aberta": "104",
  "remada-curvada": "94",
  "remada-baixa": "105",
  "remada-unilateral": "96",
  "remada-serrote": "96",
  "remada-maquina": "125",
  "pulldown-braco-reto": "108",
  pullover: "99",
  "face-pull": "251",
  "levantamento-terra": "169",
  "desenvolvimento-halter": "111",
  "desenvolvimento-barra": "120",
  "desenvolvimento-maquina": "116",
  "elevacao-lateral": "184",
  "elevacao-lateral-polia": "183",
  "elevacao-frontal": "121",
  "crucifixo-invertido": "186",
  "peck-deck-invertido": "161",
  "remada-alta": "127",
  encolhimento: "129",
  "rosca-direta": "130",
  "rosca-alternada": "172",
  "rosca-martelo": "227",
  "rosca-scott": "230",
  "rosca-polia": "226",
  "triceps-corda": "136",
  "triceps-barra-polia": "135",
  "triceps-frances": "140",
  "triceps-frances-polia": "139",
  "triceps-testa": "61",
  "triceps-coice": "248",
  "agachamento-livre": "145",
  "agachamento-smith": "149",
  "agachamento-hack": "217",
  "agachamento-frontal": "204",
  "leg-press": "221",
  "leg-press-horizontal": "222",
  afundo: "208",
  bulgaro: "155",
  "cadeira-adutora": "247",
  abdutora: "158",
  "stiff-halter": "181",
  "romeno-halter": "181",
  "stiff-barra": "182",
  "mesa-flexora": "211",
  "cadeira-flexora": "213",
  "flexora-em-pe": "214",
  "elevacao-pelvica": "246",
  "panturrilha-pe": "192",
  "panturrilha-sentado": "190",
};

/** Nomes das fichas montadas à mão, diferentes dos da biblioteca (já sem o que vem entre parênteses). */
const ALIAS: Record<string, string> = {
  "puxada alta aberta": "puxada-aberta",
  "puxada frente pegada aberta": "puxada-aberta",
  "remada baixa na polia": "remada-baixa",
  "crucifixo na polia": "crossover",
  "desenvolvimento com halteres sentado": "desenvolvimento-halter",
  "rosca direta com barra w": "rosca-w",
  "rosca barra w na polia": "rosca-polia",
  "triceps corda com abertura": "triceps-corda",
  "triceps testa com barra w": "triceps-testa",
  "cadeira extensora unilateral": "cadeira-extensora",
  "leg press unilateral": "leg-press",
  "cadeira flexora sentada": "cadeira-flexora",
  "panturrilha sentada": "panturrilha-sentado",
  "extensao de quadril na polia / coice 45°": "coice-polia",
  "hip thrust com barra": "elevacao-pelvica",
  "afundo bulgaro": "bulgaro",
  "crucifixo inverso no peck deck": "peck-deck-invertido",
  "elevacao lateral unilateral no cabo": "elevacao-lateral-polia",
  "triceps frances na corda": "triceps-frances-polia",
};
const BICYCLE = "0284"; // abdominal bicicleta não está na biblioteca

const norm = (s: string) =>
  s
    .split(" (")[0]
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

/** Nome (da ficha ou da biblioteca) → número no acervo indicado. */
const byName = (ids: Record<string, string>) =>
  new Map<string, string>([
    ...LIBRARY.filter((e) => ids[e.key]).map((e) => [norm(e.name), ids[e.key]] as const),
    ...Object.entries(ALIAS)
      .filter(([, key]) => ids[key])
      .map(([n, key]) => [n, ids[key]] as const),
  ]);
const DRAWINGS = byName(BY_KEY).set("abdominal bicicleta", BICYCLE);
const VIDEOS = byName(VIDEO);
const MODELS = new Map([...byName(MODEL), ...Object.entries(MODEL_BY_NAME)]);

export const ILLUSTRATION_IDS: ReadonlySet<string> = new Set(DRAWINGS.values());
export const VIDEO_IDS: ReadonlySet<string> = new Set(VIDEOS.values());

export type ExerciseMedia = {
  /** Id do modelo 3D. */
  model: string | null;
  /** Desenho com dois quadros lado a lado (início | fim). */
  drawing: string | null;
  video: { src: string; poster: string } | null;
};

/** Modelo 3D, vídeo e desenho do exercício pelo nome, ou null se não houver nenhum. */
export function mediaFor(name: string): ExerciseMedia | null {
  const n = norm(name);
  const d = DRAWINGS.get(n);
  const v = VIDEOS.get(n);
  const model = MODELS.get(n) ?? null;
  if (!d && !v && !model) return null;
  return {
    model,
    drawing: d ? `/exercicios/${d}.webp` : null,
    video: v ? { src: `/exercicios/video/${v}.mp4`, poster: `/exercicios/video/${v}.webp` } : null,
  };
}

/**
 * Imagens de todos os exercícios de uma ficha, sem repetir. Os vídeos não ficam offline, e o modelo
 * 3D fica depois de aberto uma vez.
 */
export const programImages = (p: Pick<Program, "templates" | "recovery">, body: Body): string[] => [
  ...new Set([
    ...Object.values(p.templates)
      .flatMap((t) => [...t.main, ...t.acc])
      .map((e) => mediaFor(e.name))
      .flatMap((m) => [m?.model && modelPoster(m.model, body), m?.drawing, m?.video?.poster])
      .filter((x) => typeof x === "string"),
    // Aquecimento, desaquecimento e mobilidade: a capa do modelo.
    ...[
      ...Object.values(p.templates).flatMap((t) =>
        [...t.warmup, ...t.cooldown].flatMap((x) => howTo(x, muscleGroups([...t.main, ...t.acc]))),
      ),
      ...p.recovery.flows.flatMap((f) => f.items.flatMap((x) => howTo(x))),
    ].flatMap((m) => (m.model ? [modelPoster(m.model, body)] : [])),
  ]),
];

/** Chaves ligadas que não existem na biblioteca (conferido no teste). */
export const unknownKeys = () =>
  [BY_KEY, VIDEO, MODEL]
    .flatMap((m) => Object.keys(m))
    .concat(Object.values(ALIAS))
    .filter((k) => !LIB[k]);

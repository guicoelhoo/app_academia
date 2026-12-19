// Qual ilustração mostra cada exercício. Arquivos em public/exercicios (scripts/ilustracoes.mts),
// do acervo do Everkinetic, com o número de lá. Só entra quando o desenho mostra o mesmo movimento
// no mesmo tipo de aparelho: ilustração errada ensina errado. Sem par, o app mostra o músculo.
import { LIB, LIBRARY } from "./builder/library";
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
};
const BICYCLE = "0284"; // abdominal bicicleta não está na biblioteca

const norm = (s: string) =>
  s
    .split(" (")[0]
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const BY_NAME = new Map<string, string>([
  ...LIBRARY.filter((e) => BY_KEY[e.key]).map((e) => [norm(e.name), BY_KEY[e.key]] as const),
  ...Object.entries(ALIAS).map(([n, key]) => [n, BY_KEY[key]] as const),
  ["abdominal bicicleta", BICYCLE],
]);

export const ILLUSTRATION_IDS: ReadonlySet<string> = new Set(BY_NAME.values());

/** Caminho da ilustração pelo nome do exercício (da ficha ou da biblioteca), ou null. */
export function illustrationFor(name: string): string | null {
  const id = BY_NAME.get(norm(name));
  return id ? `/exercicios/${id}.webp` : null;
}

/** Ilustrações de todos os exercícios de uma ficha, sem repetir. */
export const programIllustrations = (p: Pick<Program, "templates">): string[] => [
  ...new Set(
    Object.values(p.templates)
      .flatMap((t) => [...t.main, ...t.acc])
      .map((e) => illustrationFor(e.name))
      .filter((x) => x != null),
  ),
];

/** Chaves ligadas que não existem na biblioteca (conferido no teste). */
export const unknownKeys = () =>
  [...Object.keys(BY_KEY), ...Object.values(ALIAS)].filter((k) => !LIB[k] || !BY_KEY[k]);

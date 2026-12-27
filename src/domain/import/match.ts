// Reconhece o nome de um exercício escrito do jeito da pessoa ("Pulley frente", "Leg 45", "Supino
// reto c/ halteres") na biblioteca do app. Um acerto errado em silêncio é pior que nenhum: só é
// "certo" quando todas as palavras batem com um nome conhecido; o resto é palpite, para conferir.
import { LIB, LIBRARY, type Equip } from "../builder/library";
import type { MuscleGroup } from "../program/schema";

/** Sem acento e em minúsculas, com o mesmo número de letras do original (as posições batem). */
export const flat = (s: string) =>
  [...s.normalize("NFC")]
    .map((c) => {
      const f = c.normalize("NFD")[0].toLowerCase();
      return f.length === c.length ? f : c;
    })
    .join("");

// Expressões que valem por uma palavra só.
const PHRASES: [RegExp, string][] = [
  [/\b(hip ?thrust|elevacao (de )?quadril)\b/g, "elevacao pelvica"],
  [/\babdominal (de )?(bicicleta|bike)\b/g, "abdominalbicicleta"],
  [/\bleg ?press\b|\bleg(?= ?45\b)/g, "legpress"],
  [/\bleg ?curl\b/g, "flexora"],
  [/\bleg ?extension\b/g, "extensora"],
  [/\bleg\b/g, "legpress"],
  [/\bbench press\b/g, "supino"],
  [/\b(pec|peck)[ -]?(deck|fly)\b|\bvoador\b|\bpeck\b/g, "peckdeck"],
  [/\bcross[ -]?over\b|\bcross\b/g, "crossover"],
  [/\blat pull ?down\b/g, "puxada frente"],
  [/\bpull[ -]?down\b/g, "pulldown"],
  [/\bpull[ -]?over\b/g, "pullover"],
  [/\bface[ -]?pull\b/g, "facepull"],
  [/\bstep[ -]?up\b/g, "stepup"],
  [/\bdead[ -]?bug\b/g, "deadbug"],
  [/\bt[ -]?bar\b/g, "cavalinho"],
  [/\bgood[ -]?morning\b|\bbom dia\b/g, "goodmorning"],
  [/\brussian twist\b/g, "rotacao russa"],
  [/\bkick[ -]?back\b/g, "coice"],
  [/\bbarra (w|ez)\b/g, "barraw"],
  [/\b(romanian deadlift|rdl|levantamento romeno|terra romeno)\b/g, "romeno"],
  [/\b(levantamento terra|deadlift)\b/g, "terra"],
  [/\bpush[ -]?ups?\b|\bflexao de bracos?\b|\bflexoes\b/g, "flexao"],
  [/\b(pulley|puxador) (costas|nuca)\b/g, "puxada nuca"],
  [/\b(pulley|puxador|puxada) (na |pela )?(frente|frontal|alta|alto)\b/g, "puxada frente"],
  [/\bpuxador\b/g, "puxada"],
  [/\b(quatro|4) apoios\b/g, "apoios"],
  [/\bem pe\b/g, "empe"],
  [/\bpeso (do )?corpo(ral)?\b/g, ""],
];

const SAME: Record<string, string> = {};
for (const [to, from] of Object.entries({
  halter: "halteres hbc hbs dumbbell dumbbells db",
  maquina: "maq aparelho articulada articulado machine convergente",
  polia: "cabo cabos polias pulley cable",
  unilateral: "uni unil unilat",
  cadeira: "cad",
  extensora: "ext extensor extensoras",
  flexora: "flexor flexoras",
  adutora: "adutor adutores aducao",
  abdutora: "abdutor abdutores abducao",
  elevacao: "elev elevacoes",
  lateral: "lat laterais",
  frontal: "front frontais",
  desenvolvimento: "desenv shoulder militar overhead",
  inclinado: "incl inclinada inclinados",
  declinado: "decl declinada",
  sentado: "sent sentada",
  agachamento: "agach agacha agachamentos squat",
  panturrilha: "pant panturrilhas gemeos gemeo",
  triceps: "tric",
  biceps: "bic",
  alternada: "alt alternado alternadas",
  invertido: "invertida inverso inversa reverso reversa invert",
  aberta: "aberto",
  fechada: "fechado",
  supinada: "supinado",
  crucifixo: "cruc crucifixos fly flyes flys",
  abdominal: "abd abdominais abdomen abs",
  remada: "rem row",
  bulgaro: "bulgara",
  passada: "passadas avanco avancos lunge lunges",
  afundo: "afundos",
  pernas: "perna",
  bike: "bicicleta ergometrica spinning",
  gluteo: "gluteos glute",
  rosca: "roscas curl",
  martelo: "hammer",
  prancha: "plank",
  supino: "sup",
  arnold: "arnoldpress",
  elastico: "elasticos",
}))
  for (const f of from.split(" ")) SAME[f] = to;

// "livre", "reta" e afins não mudam o exercício.
const STOP = new Set(
  "com c no na nos nas em de do da dos das o a os as e para p pra pro ao the with livre reta tradicional convencional simples normal graus exercicio".split(
    " ",
  ),
);
/** Pesam menos: dizem com o quê, não qual movimento. */
const LIGHT = new Set(
  "halter barra maquina polia barraw smith unilateral sentado empe banco".split(" "),
);

// Outros nomes de cada exercício, do jeito que aparece em fichas de academia.
const ALIASES: Record<string, string[]> = {
  "supino-reto-barra": ["supino", "supino reto"],
  "supino-reto-halter": ["supino halter"],
  "supino-declinado": ["supino declinado barra", "supino declinado halter"],
  "supino-maquina": ["supino reto maquina", "chest press", "supino vertical maquina"],
  "crucifixo-halter": ["crucifixo", "crucifixo reto", "crucifixo reto halter"],
  "crucifixo-inclinado": ["crucifixo inclinado halter"],
  "peck-deck": ["crucifixo maquina", "crucifixo peckdeck", "peckdeck maquina"],
  crossover: ["crossover", "crucifixo polia", "crossover polia alta"],
  "crossover-baixo": ["crossover polia baixa", "crossover baixo"],
  flexao: ["flexao", "flexao solo", "apoio de frente"],
  "paralelas-peito": ["paralelas", "paralela", "mergulho paralelas"],
  "puxada-aberta": [
    "puxada frente",
    "puxada aberta",
    "puxada",
    "puxada frente polia",
    "polia frente",
  ],
  "puxada-fechada": [
    "puxada triangulo",
    "puxada frente triangulo",
    "puxada fechada",
    "puxada neutra",
  ],
  "puxada-supinada": ["puxada frente supinada", "puxada supinada polia"],
  "barra-fixa": ["pull up", "chin up", "barra fixa aberta"],
  "remada-curvada": ["remada curvada", "remada curvada pronada", "remada barra"],
  "remada-baixa": [
    "remada baixa",
    "remada sentado",
    "remada polia",
    "remada baixa polia",
    "remada baixa triangulo",
    "remada triangulo",
    "remada sentado polia",
  ],
  "remada-unilateral": ["remada unilateral", "remada halter"],
  "remada-cavalinho": ["remada cavalinho", "remada cavalo", "cavalinho"],
  "remada-maquina": ["remada maquina sentado", "remada baixa maquina"],
  "remada-serrote": ["serrote", "serrote halter", "remada serrote halter"],
  "pulldown-braco-reto": ["pulldown", "pulldown corda", "pulldown barra", "pulldown polia"],
  pullover: ["pullover"],
  "face-pull": ["facepull polia", "facepull corda"],
  "levantamento-terra": ["terra", "terra barra"],
  hiperextensao: ["hiperextensao", "extensao lombar", "lombar banco", "banco romano", "lombar"],
  "good-morning": ["goodmorning barra"],
  "desenvolvimento-halter": ["desenvolvimento halter sentado", "desenvolvimento ombros halter"],
  "desenvolvimento-barra": ["desenvolvimento barra sentado", "desenvolvimento barra empe"],
  "desenvolvimento-maquina": ["desenvolvimento ombros maquina", "desenvolvimento maquina sentado"],
  arnold: ["arnold", "arnold press", "desenvolvimento arnold halter"],
  "elevacao-lateral": ["elevacao lateral", "elevacao lateral empe", "elevacao lateral halter empe"],
  "elevacao-lateral-polia": ["elevacao lateral unilateral polia", "elevacao lateral polia baixa"],
  "elevacao-frontal": [
    "elevacao frontal halter",
    "elevacao frontal barra",
    "elevacao frontal polia",
  ],
  "crucifixo-invertido": ["crucifixo invertido halter", "posterior ombro halter"],
  "peck-deck-invertido": [
    "crucifixo invertido maquina",
    "crucifixo invertido peckdeck",
    "voador invertido",
  ],
  "remada-alta": ["remada alta barra", "remada alta polia"],
  encolhimento: ["encolhimento", "encolhimento ombros", "encolhimento barra", "trapezio halter"],
  "rosca-direta": ["rosca direta", "rosca barra", "biceps barra", "rosca biceps barra"],
  "rosca-alternada": [
    "rosca alternada",
    "biceps alternada",
    "rosca biceps alternada",
    "biceps alternada halter",
  ],
  "rosca-martelo": ["martelo", "rosca martelo halter", "biceps martelo", "rosca martelo alternada"],
  "rosca-scott": [
    "scott",
    "rosca scott maquina",
    "rosca scott barraw",
    "biceps scott",
    "rosca banco scott",
  ],
  "rosca-polia": ["biceps polia", "rosca direta polia", "rosca biceps polia"],
  "rosca-concentrada": ["biceps concentrada", "rosca concentrada halter"],
  "rosca-inclinada": [
    "rosca inclinado",
    "rosca inclinado halter",
    "rosca banco inclinado halter",
    "rosca 45",
  ],
  "rosca-w": ["rosca barraw", "rosca direta barraw", "biceps barraw"],
  "triceps-corda": ["triceps corda", "triceps polia corda"],
  "triceps-barra-polia": [
    "triceps polia",
    "triceps barra polia",
    "triceps barra",
    "triceps pushdown",
  ],
  "triceps-frances": ["triceps frances", "triceps frances halter", "triceps frances unilateral"],
  "triceps-frances-polia": ["triceps frances corda", "triceps frances polia corda"],
  "triceps-testa": ["testa", "triceps testa barraw", "triceps testa barra", "triceps testa halter"],
  "triceps-coice": ["triceps coice halter", "coice triceps"],
  "mergulho-banco": ["triceps banco", "mergulho", "triceps mergulho", "mergulho triceps banco"],
  "supino-fechado": ["supino fechado barra", "supino pegada fechada"],
  "agachamento-livre": ["agachamento", "agachamento barra"],
  "agachamento-smith": ["agachamento smith", "agachamento barra guiada", "smith"],
  "agachamento-hack": ["hack", "hack maquina", "agachamento hack maquina", "hack squat"],
  "agachamento-goblet": ["goblet", "agachamento halter", "goblet squat"],
  "agachamento-frontal": ["agachamento frontal barra", "front squat"],
  "leg-press": ["legpress", "legpress 45", "legpress inclinado"],
  "leg-press-horizontal": ["legpress horizontal maquina", "legpress 180"],
  "cadeira-extensora": ["extensora", "extensora maquina"],
  afundo: ["afundo", "afundo halter"],
  passada: ["passada", "passada halter", "passada caminhando"],
  bulgaro: ["bulgaro", "agachamento bulgaro halter", "afundo bulgaro"],
  "step-up": ["stepup", "subida banco", "subida caixote"],
  sissy: ["sissy"],
  "cadeira-adutora": ["adutora", "adutora maquina"],
  "stiff-halter": ["stiff halter"],
  "stiff-barra": ["stiff", "stiff barra"],
  "romeno-halter": ["romeno halter", "romeno"],
  "mesa-flexora": ["mesa flexora", "flexora deitado", "flexora mesa"],
  "cadeira-flexora": ["cadeira flexora", "flexora sentado", "cadeira flexora sentado"],
  "flexora-em-pe": ["flexora empe", "flexora empe unilateral", "flexora unilateral"],
  nordico: ["nordico", "nordica", "flexao nordica"],
  "elevacao-pelvica": ["elevacao pelvica", "elevacao pelvica barra"],
  "ponte-gluteo": ["ponte", "ponte solo"],
  abdutora: ["abdutora", "abdutora maquina", "abdutora sentado"],
  "coice-polia": ["coice", "gluteo polia", "coice gluteo polia"],
  "abducao-polia": ["abdutora polia", "abdutora quadril polia"],
  "gluteo-4-apoios": ["apoios", "gluteo apoios", "gluteo caneleira", "coice caneleira"],
  "agachamento-sumo": ["sumo", "agachamento sumo halter"],
  "kickback-maquina": ["gluteo maquina", "coice maquina"],
  "extensao-quadril": ["extensao quadril"],
  "panturrilha-pe": ["panturrilha empe maquina", "panturrilha maquina"],
  "panturrilha-sentado": ["panturrilha sentado maquina", "soleo"],
  "panturrilha-leg": ["panturrilha legpress", "panturrilha legpress 45"],
  "abdominal-crunch": ["crunch", "abdominal supra", "abdominal solo", "supra", "abdominal reto"],
  "abdominal-polia": [
    "abdominal polia",
    "crunch polia",
    "abdominal corda",
    "abdominal polia crunch",
  ],
  "elevacao-pernas": ["elevacao pernas", "abdominal elevacao pernas"],
  pallof: ["pallof"],
  "abdominal-infra": ["infra", "infra solo"],
  "roda-abdominal": ["abdominal roda", "ab wheel"],
  "russian-twist": ["rotacao russa abdominal", "abdominal russo"],
  "esteira-inclinada": ["caminhada inclinado", "caminhada esteira inclinado"],
  esteira: ["esteira", "corrida", "caminhada", "caminhada esteira"],
  bike: ["bike", "bike horizontal", "bike vertical"],
  escada: ["escada", "simulador escada", "stair"],
  eliptico: ["eliptico", "transport"],
  remo: ["remo", "remo maquina"],
};

const canon = (s: string) => {
  let t = ` ${flat(s)} `.replace(/[^a-z0-9]+/g, " ");
  for (const [re, to] of PHRASES) t = t.replace(re, to);
  return t
    .split(" ")
    .filter((w) => w && !STOP.has(w))
    .map((w) => SAME[w] ?? w);
};

const NAMES = LIBRARY.flatMap((e) =>
  [e.name, e.name.replace(/\(.*?\)/g, ""), ...(ALIASES[e.key] ?? [])].map((n) => ({
    key: e.key,
    cardio: !!e.cardio,
    words: new Set(canon(n)),
  })),
);
const VOCAB = new Set(NAMES.flatMap((n) => [...n.words]));

/** Uma letra trocada, a mais ou a menos (digitação ou leitura de foto). */
function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1);
}
const fix = (w: string) => {
  if (VOCAB.has(w) || w.length < 5) return w;
  const hits = [...VOCAB].filter((v) => v.length >= 5 && near(w, v));
  return hits.length === 1 ? hits[0] : w;
};

const weight = (w: string) => (LIGHT.has(w) ? 0.5 : 1);
const sum = (ws: Iterable<string>) => [...ws].reduce((a, w) => a + weight(w), 0);

export type Match = { key: string; sure: boolean };

export function matchExercise(name: string): Match | null {
  const words = new Set(canon(name).map(fix));
  if (!words.size) return null;
  let best: { key: string; score: number } | null = null;
  for (const n of NAMES) {
    const both = [...words].filter((w) => n.words.has(w));
    if (both.length === words.size && both.length === n.words.size)
      return { key: n.key, sure: true };
    // Só o aparelho em comum não diz nada; cardio não vale como palpite de exercício de força.
    if (!both.some((w) => !LIGHT.has(w)) || (n.cardio && both.length < words.size)) continue;
    const score = (2 * sum(both)) / (sum(words) + sum(n.words));
    if (!best || score > best.score) best = { key: n.key, score };
  }
  return best && best.score >= 0.65 ? { key: best.key, sure: false } : null;
}

const GROUP_WORDS: [RegExp, MuscleGroup][] = [
  [/abdom|\babs?\b|prancha|crunch|obliqu|\binfra\b|\bsupra\b|\bcore\b/, "Abdômen"],
  [
    /esteira|\bbike\b|bicicleta|corrida|caminhada|eliptic|escada|cardio|\bhiit\b|pular corda/,
    "Cardio",
  ],
  [/panturr|gemeos|soleo/, "Panturrilha"],
  [/tricep|mergulho/, "Tríceps"],
  [/\brosca|bicep|\bcurl/, "Bíceps"],
  [/glute|abdut|abducao|pelvic|coice|thrust/, "Glúteo"],
  [/flexora|stiff|romeno|posterior(?!.*ombro)|isquio/, "Posterior"],
  [/lombar|hiperext|\bterra\b|deadlift/, "Lombar"],
  [
    /ombro|desenvolv|elevacao (lateral|frontal)|deltoi|encolh|trapez|manguito|rotacao (ex|in)terna/,
    "Ombros",
  ],
  [
    /agach|\bleg\b|extensora|quadricep|afundo|passada|avanco|adut|\bhack\b|\bpernas?\b|inferior/,
    "Quadríceps",
  ],
  [/supino|crucifixo|peito|peitoral|peck|cross|flexao/, "Peito"],
  [/remada|puxad|pull|costas|dorsal|barra fixa/, "Costas"],
];

/** Grupos citados num texto ("Peito e tríceps"), na ordem em que aparecem. */
export function groupsIn(text: string): MuscleGroup[] {
  const t = flat(text);
  return GROUP_WORDS.map(([re, g]) => ({ g, at: t.search(re) }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((x) => x.g);
}

/** Grupo de um exercício que não está na biblioteca, pela palavra que diz o movimento. */
export function guessGroup(name: string): MuscleGroup | null {
  const t = flat(name);
  return GROUP_WORDS.find(([re]) => re.test(t))?.[1] ?? null;
}

export function guessEquip(name: string, g: MuscleGroup | null): Equip {
  const w = new Set(canon(name));
  if (g === "Cardio") return "cardio";
  if (w.has("halter")) return "halter";
  if (w.has("polia") || w.has("corda") || w.has("crossover")) return "polia";
  if (w.has("barra") || w.has("barraw")) return "barra";
  if (w.has("maquina") || w.has("cadeira") || w.has("smith")) return "máquina";
  return g === "Abdômen" ? "peso do corpo" : "máquina";
}

export const libName = (key: string) => LIB[key].name;

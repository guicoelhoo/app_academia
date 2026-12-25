// Qual modelo 3D mostra cada exercício. Os arquivos ficam em public/exercicios/3d e saem do
// scripts/modelos3d.mts, a partir do acervo talktofit-3d-exercises (MIT), e os que ele não tem, do
// scripts/movimentos3d.mts.
// Vale a mesma regra dos desenhos: só o mesmo movimento, no mesmo tipo de aparelho.

export type Body = "male" | "female";

type Answers = { figure?: unknown; body?: { sex?: unknown } } | null | undefined;

/**
 * Corpo mostrado: o escolhido nas Configurações ou, sem escolha, o do sexo respondido no primeiro
 * acesso (tudo em profiles.onboarding). Sem resposta, como em quem entrou com ficha de treinador, ou
 * com "prefiro não dizer", fica o masculino.
 */
export function bodyFor(onboarding: unknown): Body {
  const { figure, body } = (onboarding as Answers) ?? {};
  if (figure === "female" || figure === "male") return figure;
  return body?.sex === "f" ? "female" : "male";
}

/**
 * Guarda a escolha junto das respostas, sem mexer nelas: o sexo respondido entra na conta das metas.
 * Em quem não respondeu, só com a escolha, o resto do app continua tratando como sem respostas.
 */
export const withFigure = (onboarding: unknown, figure: Body) => ({
  ...(onboarding as object | null),
  figure,
});

/** Chave da biblioteca → id do modelo: o do acervo, ou um dos nossos (OWN_IDS). */
export const MODEL: Record<string, string> = {
  // Peito
  "supino-reto-barra": "barbell-bench-press",
  "supino-reto-halter": "dumbbell-bench-press",
  "supino-inclinado-barra": "barbell-incline-bench-press",
  "supino-inclinado-halter": "dumbbell-incline-bench-press",
  "supino-declinado": "decline-barbell-bench-press",
  "supino-maquina": "machine-chest-press",
  "crucifixo-halter": "dumbbell-chest-fly",
  "crucifixo-inclinado": "dumbbell-incline-chest-fly",
  "peck-deck": "machine-pec-fly",
  crossover: "cable-high-to-low-fly",
  "crossover-baixo": "cable-low-to-high-fly",
  flexao: "push-up",
  "paralelas-peito": "parralel-bar-dips",
  // Costas e lombar
  "puxada-aberta": "wide-grip-lat-pulldown",
  "puxada-fechada": "neutral-grip-lat-pulldown",
  "puxada-supinada": "underhand-lat-pulldown",
  "barra-fixa": "pull-ups",
  "remada-curvada": "barbell-bent-over-row-overhand",
  "remada-baixa": "machine-seated-cable-row",
  "remada-unilateral": "dumbbell-row-unilateral",
  "remada-serrote": "dumbbell-row-unilateral",
  "remada-cavalinho": "landmine-t-bar-rows",
  "remada-maquina": "machine-neutral-row",
  "pulldown-braco-reto": "straight-arm-lat-pulldown",
  pullover: "dumbbell-pullover",
  "face-pull": "machine-face-pulls",
  "levantamento-terra": "barbell-deadlift",
  hiperextensao: "machine-45-degree-back-extension",
  "good-morning": "barbell-good-morning",
  // Ombros
  "desenvolvimento-halter": "dumbbell-seated-overhead-press",
  "desenvolvimento-barra": "barbell-overhead-press",
  "desenvolvimento-maquina": "machine-front-military-press",
  arnold: "arnold-press",
  "elevacao-lateral": "dumbbell-lateral-raise",
  "elevacao-lateral-polia": "cable-low-single-arm-lateral-raise",
  "elevacao-frontal": "dumbbell-front-raise",
  "crucifixo-invertido": "dumbbell-rear-delt-fly",
  "peck-deck-invertido": "reverse-pec-deck",
  "remada-alta": "barbell-upright-row",
  encolhimento: "dumbbell-shrug",
  // Bíceps
  "rosca-direta": "barbell-curl",
  "rosca-alternada": "dumbbell-alternating-curl",
  "rosca-martelo": "dumbbell-hammer-curl",
  "rosca-scott": "machine-preacher-curl",
  "rosca-polia": "cable-bar-curl",
  "rosca-concentrada": "dumbbell-concentration-curl",
  "rosca-inclinada": "dumbbell-incline-curl",
  "rosca-w": "ez-bar-curl",
  // Tríceps
  "triceps-corda": "cable-rope-pushdown",
  "triceps-barra-polia": "cable-bar-pushdown",
  "triceps-frances": "dumbbell-seated-overhead-tricep-extension",
  "triceps-frances-polia": "cable-rope-overhead-tricep-extension",
  "triceps-testa": "ez-bar-skullcrusher",
  "triceps-coice": "dumbbell-tricep-kickback",
  "mergulho-banco": "bench-dips",
  "supino-fechado": "barbell-close-grip-bench-press",
  // Pernas e glúteo
  "agachamento-livre": "barbell-squat",
  "agachamento-smith": "smith-machine-squat",
  "agachamento-hack": "machine-hack-squat",
  "agachamento-goblet": "dumbbell-goblet-squat",
  "agachamento-frontal": "front-squat",
  "agachamento-sumo": "dumbbell-sumo-squat",
  "leg-press": "machine-leg-press",
  "leg-press-horizontal": "machine-horizontal-leg-press",
  "cadeira-extensora": "machine-leg-extension",
  afundo: "dumbbell-reverse-lunge",
  passada: "dumbbell-walking-lunges",
  bulgaro: "dumbbell-bulgarian-split-squat",
  "step-up": "dumbbell-step-up-low",
  sissy: "sissy-squat",
  "cadeira-adutora": "machine-hip-adduction",
  abdutora: "machine-hip-abduction",
  "abdutora-inclinada": "leaning-hip-abduction",
  "stiff-halter": "dumbbell-stiff-leg-deadlift",
  "stiff-barra": "barbell-stiff-leg-deadlifts",
  "romeno-halter": "hip-hinge-speed-romanian-deadlift",
  "mesa-flexora": "lying-leg-curl",
  "cadeira-flexora": "seated-leg-curl",
  "flexora-em-pe": "standing-leg-curl",
  nordico: "nordic-hamstring-curl",
  "elevacao-pelvica": "barbell-hip-thrust",
  "elevacao-pelvica-maquina": "machine-hip-thrust",
  "ponte-gluteo": "glute-bridge",
  "coice-polia": "cable-kickback",
  "extensao-quadril": "cable-kickback",
  "abducao-polia": "standing-cable-hip-abduction",
  "gluteo-4-apoios": "quadruped-bent-knee-hip-extension",
  "kickback-maquina": "glute-kickback-machine",
  "panturrilha-pe": "standing-calf-raise-machine",
  "panturrilha-sentado": "calf-raise-seated",
  "panturrilha-leg": "horizontal-leg-press-calf-press",
  "panturrilha-unilateral": "dumbbell-single-leg-calf-raise",
  // Abdômen
  prancha: "front-plank",
  "prancha-lateral": "elbow-side-plank",
  "abdominal-crunch": "crunches",
  "abdominal-polia": "kneeling-cable-crunch",
  "elevacao-pernas": "lying-straight-leg-raise",
  "dead-bug": "dead-bug",
  pallof: "pallof-press",
  "abdominal-infra": "reverse-crunch",
  "russian-twist": "bodyweight-russian-twist",
  "roda-abdominal": "ab-wheel-rollout",
  // Cardio
  "esteira-inclinada": "incline-treadmill-walk",
  esteira: "treadmill-run",
  bike: "indoor-cycling-spin",
  escada: "stair-climber",
  eliptico: "elliptical",
  remo: "rowing-machine-steady-state",
};

/** Nomes das fichas com modelo próprio, sem par na biblioteca (já sem acento e parênteses). */
export const MODEL_BY_NAME: Record<string, string> = {
  "abdominal bicicleta": "bicycle-crunches",
  "bulgaro no smith": "smith-machine-bulgarian-split-squat",
  "leg press unilateral": "machine-45-degree-single-leg-press",
};

/** Movimento de aquecimento ou alongamento (src/domain/howTo.ts) → id no acervo. */
export const WARMUP_MODEL: Record<string, string> = {
  bracos: "arm-circles-front-back",
  escapulas: "seated-shoulder-rolls-scapular-retraction",
  "rotacao-externa": "band-external-rotation",
  "face-pull": "machine-face-pulls",
  "rotacao-toracica": "open-book-rotation",
  "gato-camelo": "cat-camel",
  "90-90": "90-90-hip-switches",
  tornozelo: "knee-to-wall-ankle-dorsiflexion-test",
  ponte: "glute-bridge",
  "dead-bug": "dead-bug",
  perdigueiro: "bird-dog",
  pendurar: "dead-hang",
  "elevacao-leve": "dumbbell-lateral-raise",
  "flexor-quadril": "half-kneeling-hip-flexor-rock",
  adutor: "adductor-groin-stretch",
  cobra: "abdominals-stretch-variation-one",
};

/** Feitos aqui, por scripts/movimentos3d.mts: não existem no acervo. */
export const OWN_IDS: ReadonlySet<string> = new Set([
  "ab-wheel-rollout",
  "barbell-good-morning",
  "dumbbell-alternating-curl",
  "ez-bar-curl",
  "leaning-hip-abduction",
  "standing-leg-curl",
  "underhand-lat-pulldown",
]);

export const MODEL_IDS: ReadonlySet<string> = new Set([
  ...Object.values(MODEL),
  ...Object.values(MODEL_BY_NAME),
  ...Object.values(WARMUP_MODEL),
]);

const BASE = "/exercicios/3d";
export const modelPoster = (id: string, body: Body) => `${BASE}/capas/${id}-${body}.webp`;
export const modelFile = {
  clip: (id: string, body: Body) => `${BASE}/clips/${id}-${body}.gz`,
  rig: (name: string) => `${BASE}/corpos/${name}.gz`,
  equipment: (name: string) => `${BASE}/aparelhos/${name}.gz`,
  skin: (body: Body) => `${BASE}/corpos/${body}.webp`,
};

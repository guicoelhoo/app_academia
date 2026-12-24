// "Como fazer" dos aquecimentos, alongamentos e mobilidade. As fichas guardam só o texto de cada
// item ("Pombo no banco: 30 s por lado"), então o movimento é achado pelo nome, na hora de mostrar:
// vale também para fichas já salvas, e nada muda no banco.
import type { WarmupPlan } from "./loads";
import { WARMUP_MODEL } from "./models3d";
import type { MuscleGroup } from "./program/schema";

export type Move = {
  id: string;
  title: string;
  /** Nome curto, para a aba quando o item tem mais de um movimento. */
  tab: string;
  steps: string[];
  /** Onde se sente, ou o que evitar. */
  tip: string;
  model: string | null;
};

const M: Record<string, Omit<Move, "id" | "model">> = {
  // Aquecimento e mobilidade
  bracos: {
    title: "Círculos com os braços",
    tab: "Braços",
    steps: [
      "Em pé, deixe os braços soltos ao lado do corpo.",
      "Faça círculos grandes e lentos para a frente, 10 vezes.",
      "Repita para trás, 10 vezes.",
    ],
    tip: "Se o ombro estalar ou incomodar, faça círculos menores.",
  },
  escapulas: {
    title: "Rolar os ombros",
    tab: "Escápulas",
    steps: [
      "Sentado ou em pé, suba os ombros em direção às orelhas.",
      "Leve os ombros para trás, juntando as escápulas, os ossos de trás do ombro.",
      "Desça devagar e recomece, 10 vezes.",
    ],
    tip: "O movimento é dos ombros. Os braços ficam soltos.",
  },
  "rotacao-externa": {
    title: "Rotação externa de ombro",
    tab: "Rotação",
    steps: [
      "Segure o elástico com as duas mãos, palmas para cima e cotovelos dobrados, colados no corpo.",
      "Abra as mãos para os lados, sem descolar os cotovelos.",
      "Volte devagar.",
    ],
    tip: "Assim os dois lados trabalham juntos. Na polia, faça um braço de cada vez, com o cotovelo colado do mesmo jeito.",
  },
  "face-pull": {
    title: "Puxada para o rosto (face pull)",
    tab: "Face pull",
    steps: [
      "Prenda o elástico ou a corda da polia na altura do rosto e dê um passo para trás.",
      "Puxe em direção ao rosto, abrindo os cotovelos para os lados.",
      "Junte as escápulas no fim e volte devagar.",
    ],
    tip: "Você sente atrás dos ombros. Use pouco peso: é só para aquecer.",
  },
  "abrir-elastico": {
    title: "Abrir o elástico na frente do peito",
    tab: "Elástico",
    steps: [
      "Segure o elástico à frente do peito, com os braços esticados e as mãos na largura dos ombros.",
      "Abra os braços para os lados até o elástico chegar perto do peito.",
      "Volte devagar, sem deixar o elástico puxar você.",
    ],
    tip: "Você sente entre as escápulas. Se ficar pesado, segure o elástico com as mãos mais afastadas.",
  },
  parede: {
    title: "Deslizar os braços na parede",
    tab: "Parede",
    steps: [
      "Encoste as costas na parede, com os cotovelos dobrados e as mãos para cima.",
      "Suba os braços deslizando na parede, até onde der sem desencostar.",
      "Desça devagar até os cotovelos chegarem perto das costelas.",
    ],
    tip: "Se as mãos não encostarem na parede, tudo bem. Não force as costas para compensar.",
  },
  "rotacao-toracica": {
    title: "Girar o tronco deitado de lado",
    tab: "Tronco",
    steps: [
      "Deite de lado, com os joelhos dobrados e os braços esticados à frente, uma mão sobre a outra.",
      "Abra o braço de cima até o outro lado, como quem abre um livro, e acompanhe com o olhar.",
      "Respire fundo uma vez e volte. Depois troque de lado.",
    ],
    tip: "Os joelhos ficam juntos no chão. Quem gira é o meio das costas.",
  },
  "gato-camelo": {
    title: "Soltar a coluna em quatro apoios",
    tab: "Coluna",
    steps: [
      "Apoie as mãos e os joelhos no chão.",
      "Solte o ar e arredonde as costas para cima, com o queixo no peito.",
      "Puxe o ar, desça a barriga e olhe para a frente. Alterne devagar.",
    ],
    tip: "Vá só até onde for confortável, sem forçar a lombar.",
  },
  "90-90": {
    title: "Giro de quadril sentado",
    tab: "Quadril",
    steps: [
      "Sente no chão, com os joelhos dobrados e os pés mais afastados que o quadril.",
      "Deixe os dois joelhos caírem para o mesmo lado, até perto do chão.",
      "Volte pelo meio e gire para o outro lado.",
    ],
    tip: "Apoie as mãos atrás do corpo se for difícil ficar com as costas retas.",
  },
  tornozelo: {
    title: "Mobilidade de tornozelo na parede",
    tab: "Tornozelo",
    steps: [
      "Ajoelhe com um joelho só, de frente para a parede, e ponha o outro pé a um palmo dela.",
      "Leve o joelho da frente até a parede, sem tirar o calcanhar do chão.",
      "Volte e repita. Depois troque de lado.",
    ],
    tip: "Se o calcanhar subir, chegue o pé mais perto da parede.",
  },
  ponte: {
    title: "Ponte de glúteo",
    tab: "Ponte",
    steps: [
      "Deite de costas, com os joelhos dobrados e os pés no chão, perto do quadril.",
      "Suba o quadril apertando o glúteo, até o corpo ficar reto dos ombros aos joelhos.",
      "Segure 1 segundo e desça devagar.",
    ],
    tip: "Você sente o glúteo, não a lombar. Se a lombar cansar, suba menos.",
  },
  miniband: {
    title: "Caminhada lateral com miniband",
    tab: "Miniband",
    steps: [
      "Ponha a miniband, o elástico curto em forma de anel, logo acima dos joelhos.",
      "Dobre um pouco os joelhos e dê passos para o lado, sem juntar os pés.",
      "Faça os passos para um lado e depois volte para o outro.",
    ],
    tip: "Você sente a lateral do quadril. Sem miniband, faça o mesmo movimento, mais devagar.",
  },
  "balanco-pernas": {
    title: "Balanço de pernas",
    tab: "Pernas",
    steps: [
      "Em pé, segure em algo firme.",
      "Balance uma perna para a frente e para trás, solta, 10 vezes.",
      "Troque de perna.",
    ],
    tip: "O tronco fica parado. Aumente o balanço aos poucos.",
  },
  "circulos-quadril": {
    title: "Círculos de quadril em quatro apoios",
    tab: "Quadril",
    steps: [
      "Apoie as mãos e os joelhos no chão.",
      "Tire um joelho do chão e desenhe um círculo grande com ele, para o lado e para trás.",
      "Faça 5 círculos para cada direção e troque de perna.",
    ],
    tip: "As costas ficam paradas. Só o quadril se mexe.",
  },
  "dead-bug": {
    title: "Abdominal com braço e perna alternados",
    tab: "Abdômen",
    steps: [
      "Deite de costas, com os braços para cima e os joelhos dobrados sobre o quadril.",
      "Desça um braço para trás e estique a perna do lado contrário, sem encostar no chão.",
      "Volte e troque de lado.",
    ],
    tip: "A lombar fica colada no chão o tempo todo. Se ela subir, estique menos a perna.",
  },
  perdigueiro: {
    title: "Braço e perna opostos em quatro apoios",
    tab: "Equilíbrio",
    steps: [
      "Apoie as mãos e os joelhos no chão, com as costas retas.",
      "Estique um braço para a frente e a perna do lado contrário para trás.",
      "Segure 2 segundos, volte e troque de lado.",
    ],
    tip: "O quadril não gira. Se perder o equilíbrio, estique só a perna.",
  },
  pendurar: {
    title: "Pendurar na barra",
    tab: "Barra",
    steps: [
      "Segure a barra com as mãos na largura dos ombros.",
      "Tire os pés do chão e deixe o corpo solto, com os braços esticados.",
      "Respire devagar até acabar o tempo.",
    ],
    tip: "Se as mãos não aguentarem, deixe as pontas dos pés em um banco para aliviar o peso.",
  },
  "agachamento-profundo": {
    title: "Ficar agachado segurando no rack",
    tab: "Agachar",
    steps: [
      "Fique de frente para o rack, a gaiola de agachamento, e segure nele com as duas mãos.",
      "Agache até onde conseguir, com os calcanhares no chão.",
      "Fique parado embaixo, com o peito aberto, respirando.",
    ],
    tip: "Se os calcanhares subirem, desça menos ou apoie-os em anilhas finas.",
  },
  respiracao: {
    title: "Respiração lenta deitado",
    tab: "Respirar",
    steps: [
      "Deite de costas, com os joelhos dobrados e uma mão na barriga.",
      "Puxe o ar pelo nariz por 4 segundos, enchendo a barriga.",
      "Solte pela boca por 6 segundos.",
    ],
    tip: "Se der tontura, volte a respirar normalmente.",
  },
  "elevacao-leve": {
    title: "Elevação lateral leve",
    tab: "Lateral",
    steps: [
      "Em pé, segure um halter bem leve em cada mão.",
      "Suba os braços para os lados até a altura dos ombros.",
      "Desça devagar.",
    ],
    tip: "É aquecimento: termine sem cansar.",
  },
  "triceps-leve": {
    title: "Tríceps leve na polia",
    tab: "Tríceps",
    steps: [
      "De frente para a polia alta, segure a barra ou a corda com os cotovelos colados no corpo.",
      "Empurre para baixo até esticar os braços.",
      "Volte devagar, sem mexer os cotovelos.",
    ],
    tip: "É aquecimento: use pouco peso e termine sem cansar.",
  },

  // Alongamentos
  peito: {
    title: "Alongamento de peito na porta",
    tab: "Peito",
    steps: [
      "Apoie o antebraço no batente da porta ou em uma coluna, com o cotovelo na altura do ombro.",
      "Dê um passo à frente com o pé do mesmo lado e gire o corpo para o lado contrário.",
      "Pare quando sentir puxar, respire e segure. Depois troque de lado.",
    ],
    tip: "Você sente na frente do peito. Se doer no ombro, baixe o cotovelo.",
  },
  costas: {
    title: "Alongamento de costas segurando no rack",
    tab: "Costas",
    steps: [
      "Segure em uma coluna do rack, ou em algo firme, com uma mão, na altura da cintura.",
      "Leve o quadril para trás e desça o tronco, com o braço esticado.",
      "Incline o corpo para o lado do braço livre, respire e segure. Depois troque de lado.",
    ],
    tip: "Você sente na lateral das costas, abaixo da axila.",
  },
  ombro: {
    title: "Alongamento de ombro",
    tab: "Ombros",
    steps: [
      "Cruze um braço esticado na frente do peito.",
      "Com a outra mão, puxe o braço em direção ao corpo.",
      "Segure e troque de lado.",
    ],
    tip: "Você sente atrás do ombro. Deixe o ombro baixo, longe da orelha.",
  },
  triceps: {
    title: "Alongamento de tríceps",
    tab: "Tríceps",
    steps: [
      "Levante um braço e dobre o cotovelo, com a mão atrás da cabeça.",
      "Com a outra mão, puxe o cotovelo de leve para trás.",
      "Segure e troque de lado.",
    ],
    tip: "Você sente atrás do braço. Não empurre a cabeça para a frente.",
  },
  biceps: {
    title: "Alongamento de bíceps",
    tab: "Bíceps",
    steps: [
      "Apoie a palma da mão em uma parede atrás de você, com o braço esticado e abaixo do ombro.",
      "Gire o corpo devagar para o lado contrário.",
      "Segure e troque de lado.",
    ],
    tip: "Você sente na frente do braço. Se doer no ombro, baixe a mão.",
  },
  crianca: {
    title: "Alongamento de costas ajoelhado",
    tab: "Lombar",
    steps: [
      "Ajoelhe no chão e sente sobre os calcanhares.",
      "Incline o tronco para a frente e estique os braços no chão.",
      "Encoste a testa no chão, respire fundo e fique.",
    ],
    tip: "Você sente nas costas. Se incomodar o joelho, ponha uma toalha dobrada entre a coxa e a panturrilha.",
  },
  cobra: {
    title: "Extensão de tronco no chão",
    tab: "Abdômen",
    steps: [
      "Deite de barriga para baixo, com as mãos no chão ao lado do peito.",
      "Suba o peito empurrando o chão, sem tirar o quadril do lugar.",
      "Olhe para a frente, respire e segure.",
    ],
    tip: "Você sente a barriga esticar. Se a lombar doer, fique apoiado nos antebraços.",
  },
  "flexor-quadril": {
    title: "Alongamento da frente do quadril",
    tab: "Quadril",
    steps: [
      "Ajoelhe com um joelho só e deixe o outro pé à frente, no chão.",
      "Aperte o glúteo da perna de trás e leve o quadril para a frente, com o tronco reto.",
      "Segure e troque de lado.",
    ],
    tip: "Você sente na frente do quadril da perna de trás. Ponha uma toalha embaixo do joelho.",
  },
  adutor: {
    title: "Alongamento da parte interna da coxa",
    tab: "Virilha",
    steps: [
      "Sente no chão, com as pernas esticadas e abertas até onde for confortável.",
      "Com as costas retas, leve as mãos para a frente.",
      "Pare quando sentir puxar, respire e segure.",
    ],
    tip: "Você sente na parte de dentro das coxas. Se for difícil, dobre um pouco os joelhos.",
  },
  quadriceps: {
    title: "Alongamento da frente da coxa",
    tab: "Quadríceps",
    steps: [
      "Em pé, segure em algo firme.",
      "Dobre um joelho e puxe o pé em direção ao glúteo.",
      "Deixe os joelhos juntos, segure e troque de lado.",
    ],
    tip: "Você sente na frente da coxa. Se não alcançar o pé, segure a barra da calça ou uma toalha.",
  },
  posterior: {
    title: "Alongamento de trás da coxa",
    tab: "Posterior",
    steps: [
      "Deite de costas e passe uma faixa ou toalha na sola de um pé.",
      "Suba essa perna quase esticada, puxando a faixa.",
      "Pare quando sentir puxar, respire e segure. Depois troque de lado.",
    ],
    tip: "Você sente atrás da coxa. Se sentir formigar, dobre um pouco o joelho.",
  },
  "gluteo-banco": {
    title: "Alongamento de glúteo no banco",
    tab: "Glúteo",
    steps: [
      "Em pé, de frente para o banco, apoie a canela da perna da frente deitada sobre ele.",
      "Deixe a outra perna esticada para trás, com o pé no chão.",
      "Incline o tronco para a frente, respire e segure. Depois troque de lado.",
    ],
    tip: "Você sente no glúteo da perna de cima. Se doer o joelho, faça deitado, cruzando um tornozelo sobre o outro joelho.",
  },
  "gluteo-chao": {
    title: "Alongamento de glúteo no chão",
    tab: "Glúteo",
    steps: [
      "Em quatro apoios, leve um joelho para a frente e deite a canela no chão, atravessada.",
      "Estique a outra perna para trás e desça o quadril.",
      "Incline o tronco para a frente, respire e segure. Depois troque de lado.",
    ],
    tip: "Você sente no glúteo da perna da frente. Se doer o joelho, faça deitado, cruzando um tornozelo sobre o outro joelho.",
  },
  "gluteo-deitado": {
    title: "Alongamento de glúteo deitado",
    tab: "Glúteo",
    steps: [
      "Deite de costas, com os joelhos dobrados, e cruze um tornozelo sobre o outro joelho.",
      "Segure atrás da coxa de baixo e puxe em direção ao peito.",
      "Respire e segure. Depois troque de lado.",
    ],
    tip: "Você sente no glúteo da perna cruzada. A cabeça fica no chão.",
  },
  lombar: {
    title: "Alongamento de lombar deitado",
    tab: "Lombar",
    steps: [
      "Deite de costas e abrace os dois joelhos.",
      "Puxe os joelhos em direção ao peito.",
      "Respire devagar e fique.",
    ],
    tip: "Você sente a parte baixa das costas soltar. Não precisa puxar com força.",
  },
  panturrilha: {
    title: "Alongamento de panturrilha na parede",
    tab: "Panturrilha",
    steps: [
      "Apoie as mãos na parede e dê um passo para trás com uma perna.",
      "Com essa perna esticada e o calcanhar no chão, leve o corpo para a frente.",
      "Segure e troque de lado.",
    ],
    tip: "Você sente atrás da perna, abaixo do joelho. O pé de trás aponta para a parede.",
  },
};

export const MOVE_IDS = Object.keys(M);
const move = (id: string): Move => ({ id, model: WARMUP_MODEL[id] ?? null, ...M[id] });

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[“”"]/g, "")
    .toLowerCase();

/** Do nome mais específico para o mais geral: o trecho reconhecido não conta de novo. */
const NAMES: [RegExp, string][] = [
  [/pombo no banco/, "gluteo-banco"],
  [/(postura do )?pombo( no chao)?/, "gluteo-chao"],
  [/figura 4( \(gluteo( medio)?\))?/, "gluteo-deitado"],
  [/ponte de gluteos?/, "ponte"],
  [/(caminhada lateral( com miniband)?|miniband lateral)/, "miniband"],
  [/(transicao |quadril )?90\/90( de quadril)?/, "90-90"],
  [/circulos de quadril/, "circulos-quadril"],
  [/balanco de pernas/, "balanco-pernas"],
  [/mobilidade de tornozelo( na parede)?/, "tornozelo"],
  [/gato-camelo/, "gato-camelo"],
  [/rotacao toracica( deitado de lado)?( livro aberto)?/, "rotacao-toracica"],
  [/rotacao externa( de ombros?)?/, "rotacao-externa"],
  [/face pull/, "face-pull"],
  [/(band )?pull-apart/, "abrir-elastico"],
  [/deslizamento na parede/, "parede"],
  [/(mobilidade|circunducao) de ombros?/, "bracos"],
  [/(mobilidade escapular|escapulas)/, "escapulas"],
  [/dead bug/, "dead-bug"],
  [/(perdigueiro|bird dog)/, "perdigueiro"],
  [/pendurar na barra/, "pendurar"],
  [/agachamento profundo segurando/, "agachamento-profundo"],
  [/respiracao lenta/, "respiracao"],
  [/postura da crianca/, "crianca"],
  [/\(cobra\)/, "cobra"],
  [/flexor(es)? de quadril/, "flexor-quadril"],
  [/posterior( de coxa)?/, "posterior"],
  [/elevacao lateral/, "elevacao-leve"],
  [/triceps leves?/, "triceps-leve"],
];
/** Só em textos de mobilidade: fora deles, a mesma palavra é outra coisa. */
const MOBILITY: [RegExp, string][] = [
  [/quadril/, "90-90"],
  [/tornozelo/, "tornozelo"],
];
const STRETCH: [RegExp, string][] = [
  [/peitoral|peito/, "peito"],
  [/dorsa(l|is)|costas/, "costas"],
  [/ombros?/, "ombro"],
  [/triceps/, "triceps"],
  [/biceps/, "biceps"],
  [/quadriceps/, "quadriceps"],
  [/adutor(es)?/, "adutor"],
  [/gluteos?/, "gluteo-deitado"],
  [/panturrilhas?/, "panturrilha"],
  [/lombar/, "lombar"],
];
/** "Alongue os músculos trabalhados": um alongamento para cada músculo do dia. */
const BY_GROUP: Partial<Record<MuscleGroup, string>> = {
  Peito: "peito",
  Costas: "costas",
  Ombros: "ombro",
  Tríceps: "triceps",
  Bíceps: "biceps",
  Quadríceps: "quadriceps",
  Posterior: "posterior",
  Glúteo: "gluteo-deitado",
  Panturrilha: "panturrilha",
  Abdômen: "cobra",
  Lombar: "crianca",
};
const MAX_STRETCHES = 4;

/** Músculos de um treino, sem repetir, na ordem dos exercícios. */
export const muscleGroups = (exs: readonly { g: MuscleGroup }[]): MuscleGroup[] => [
  ...new Set(exs.map((e) => e.g)),
];

/** Movimentos de um item da ficha, na ordem em que aparecem no texto. Vazio: nada a ensinar. */
export function howTo(text: string, groups: readonly MuscleGroup[] = []): Move[] {
  let t = norm(text);
  if (lightSets(text)) return [];
  if (/musculos trabalhados/.test(t)) {
    const ids = groups.map((g) => BY_GROUP[g]).filter((x) => x !== undefined);
    return [...new Set(ids)].slice(0, MAX_STRETCHES).map(move);
  }
  const rules = [
    ...NAMES,
    ...(/mobilidade/.test(t) ? MOBILITY : []),
    ...(/along/.test(t) ? STRETCH : []),
  ];
  const found: { at: number; id: string }[] = [];
  for (const [rx, id] of rules) {
    const m = rx.exec(t);
    if (!m) continue;
    if (!found.some((f) => f.id === id)) found.push({ at: m.index, id });
    t = t.slice(0, m.index) + "#".repeat(m[0].length) + t.slice(m.index + m[0].length);
  }
  return found.sort((a, b) => a.at - b.at).map((f) => move(f.id));
}

/**
 * Séries leves antes de um exercício ("Aproximação no 1º exercício: ...", "Stiff: 2 séries leves de
 * aquecimento"). `name`: o exercício citado, ou null quando é o primeiro do treino. `plan`: as
 * porcentagens que a ficha escreveu, se escreveu.
 */
export function lightSets(text: string): { name: string | null; plan: WarmupPlan | null } | null {
  const t = norm(text);
  const steps = [...t.matchAll(/(\d+)% ?[×x] ?(\d+)/g)].map((m): [number, number] => [
    Number(m[1]) / 100,
    Number(m[2]),
  ]);
  const bar = /barra vazia ?[×x] ?(\d+)/.exec(t);
  const plan = steps.length || bar ? { bar: bar ? Number(bar[1]) : null, steps } : null;
  if (/(1º|1o|primeiro) exercicio/.test(t)) return { name: null, plan };
  const m = /^(.+): \d+ series (leves )?de aquecimento/.exec(t);
  return m ? { name: text.slice(0, text.indexOf(":")).trim(), plan } : null;
}

/** O exercício citado em "Stiff: 2 séries leves de aquecimento"; sem nome, o primeiro com carga. */
export function lightSetsTarget<E extends { name: string; cardio?: boolean }>(
  name: string | null,
  exs: readonly E[],
): E | null {
  if (!name) return exs.find((e) => !e.cardio) ?? null;
  const n = norm(name);
  return exs.find((e) => norm(e.name).startsWith(n)) ?? null;
}

/** Nomes que só quem já treina conhece: o que é vem primeiro, e o apelido fica embaixo. */
const JARGON =
  /^(pombo|postura do pombo|band pull-apart|dead bug|perdigueiro|gato-camelo|(transicao )?90\/90|postura da crianca|flexor de quadril|rotacao toracica)/;

/** Texto da linha: o nome e, quando ajuda, uma segunda linha. */
export function itemText(text: string): { label: string; sub?: string } {
  const moves = howTo(text);
  const plain = text.replace(/: /, ", ").replace(/ \(([^()]*)\)$/, ", $1");
  if (moves.length === 1 && JARGON.test(norm(text))) return { label: moves[0].title, sub: plain };
  if (/zona 2/i.test(text)) return { label: text, sub: "Um ritmo em que dá para conversar" };
  return { label: text };
}

/** Como dividir a dose entre os movimentos de um mesmo item. */
export function splitText(text: string, moves: number): string | null {
  if (moves < 2 || /por lado|cada/.test(text)) return null;
  return /\d\s*min/.test(text) ? "Divida o tempo entre os movimentos." : null;
}

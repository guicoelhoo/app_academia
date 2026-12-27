// Montador de treino: transforma o que a pessoa escolheu (fichas, exercícios, séries × reps da
// semana 1, dias da semana) num programa de 4 semanas com progressão automática:
//   semana 1 base, 2 volume (+1 série nos principais), 3 pico (RPE mais alto, reps menores nos
//   principais), 4 deload (50–60% das séries da semana 3, RPE 6).
// O programa sai no mesmo formato dos programas de treinador e passa pelo mesmo validador.
import { z } from "zod";
import { weeklySets } from "../program/build";
import {
  MUSCLE_GROUPS,
  RETIRED_EXERCISE_IDS,
  WORKOUT_CODES,
  type Exercise,
  type ProgramBase,
  type WeekPrescription,
} from "../program/schema";
import type { Targets } from "../targets";
import { LIB, type Equip, type LibExercise } from "./library";

// ---------- entrada (o que o navegador manda; com limites, porque o cadastro é aberto) ----------
const EQUIPS = ["barra", "halter", "polia", "máquina", "peso do corpo", "cardio"] as const;

export const MAX_SESSIONS = 6;
export const MAX_EXERCISES = 12;
export const MAX_CUSTOM = 30;
export const MAX_SETS = 8;
/** `templateId` de um treino que veio da ficha da própria pessoa, não de um modelo. */
export const IMPORTED = "importado";

export const planExerciseSchema = z.object({
  key: z.string().max(40).optional(),
  custom: z
    .object({
      name: z.string().trim().min(2).max(60),
      g: z.enum(MUSCLE_GROUPS),
      equip: z.enum(EQUIPS),
      uni: z.boolean().optional(),
    })
    .optional(),
  sets: z.number().int().min(1).max(MAX_SETS),
  reps: z.string().trim().min(1).max(30),
  /** Descanso e observação da ficha importada; sem eles, valem os do app. */
  rest: z
    .string()
    .regex(/^\d{1,3}(–\d{1,3})? (s|min)$/)
    .optional(),
  note: z.string().trim().min(1).max(160).optional(),
});
export type PlanExercise = z.infer<typeof planExerciseSchema>;

export const planSessionSchema = z.object({
  code: z.enum(WORKOUT_CODES),
  name: z.string().trim().min(1).max(30),
  title: z.string().trim().min(1).max(60),
  kind: z.enum(["upper", "lower", "extra"]),
  cns: z.enum(["baixo", "médio", "alto"]),
  exercises: z.array(planExerciseSchema).min(1).max(MAX_EXERCISES),
});
export type PlanSession = z.infer<typeof planSessionSchema>;

export const planSchema = z
  .object({
    templateId: z.string().max(30),
    weekPattern: z.array(z.enum(WORKOUT_CODES).nullable()).length(7),
    sessions: z.array(planSessionSchema).min(1).max(MAX_SESSIONS),
  })
  .refine((p) => p.weekPattern.some(Boolean), "escolha ao menos um dia")
  .refine(
    (p) => p.weekPattern.every((c) => !c || p.sessions.some((s) => s.code === c)),
    "dia sem ficha",
  )
  .refine(
    (p) =>
      p.sessions.reduce((a, s) => a + s.exercises.filter((e) => e.custom).length, 0) <= MAX_CUSTOM,
    "exercícios próprios demais",
  );
export type Plan = z.infer<typeof planSchema>;

// ---------- prescrição ----------
type Resolved = {
  name: string;
  g: Exercise["g"];
  ico: Exercise["ico"];
  compound: boolean;
  uni: boolean;
  cardio: boolean;
  pr?: { key: string; name: string };
};

const ICON: Record<Equip, Exercise["ico"]> = {
  barra: "barbell",
  halter: "dumbbell",
  polia: "cable",
  máquina: "machine",
  "peso do corpo": "body",
  cardio: "cardio",
};

export function resolve(e: PlanExercise): Resolved | null {
  if (e.key) {
    const l: LibExercise | undefined = LIB[e.key];
    if (!l) return null;
    return {
      name: l.name,
      g: l.g,
      ico: l.ico,
      compound: !!l.compound,
      uni: !!l.uni,
      cardio: !!l.cardio,
      pr: l.pr,
    };
  }
  if (e.custom)
    return {
      name: e.custom.name,
      g: e.custom.g,
      ico: ICON[e.custom.equip],
      compound: false,
      uni: !!e.custom.uni,
      cardio: e.custom.equip === "cardio" || e.custom.g === "Cardio",
    };
  return null;
}

const hasText = (r: string) => /[a-zà-ú]/i.test(r);
const perSide = (r: string, uni: boolean) => (uni && !hasText(r) ? `${r} por lado` : r);

/** Reps da semana de pico nos principais: "8" → "6–8"; "8–10" → "6–8"; texto e pirâmide ("12/10/8") ficam iguais. */
export function peakReps(r: string): string {
  if (hasText(r) || r.includes("/")) return r;
  const nums = r.match(/\d+/g)?.map(Number) ?? [];
  if (!nums.length) return r;
  const top = Math.min(...nums);
  return top <= 4 ? r : `${top - 2}–${top}`;
}

function restFor(x: Resolved, main: boolean) {
  if (x.cardio) return "—";
  if (main) return "2 min";
  return x.compound ? "90 s" : "60 s";
}

function prescribe(x: Resolved, main: boolean, sets: number, reps: string): WeekPrescription[] {
  if (x.cardio) {
    const r = hasText(reps) ? reps : `${reps} min`;
    return [
      { s: 1, r, rpe: 6.5 },
      { s: 1, r, rpe: 6.5 },
      { s: 1, r, rpe: 7 },
      { s: 1, r: "10 min leve", rpe: 5 },
    ];
  }
  const r1 = perSide(reps, x.uni);
  if (main) {
    const peak = sets + 1;
    return [
      { s: sets, r: r1, rpe: 7 },
      { s: sets + 1, r: r1, rpe: 7.5 },
      { s: peak, r: perSide(peakReps(reps), x.uni), rpe: 8.5 },
      { s: Math.max(1, Math.round(peak * 0.55)), r: r1, rpe: 6 },
    ];
  }
  return [
    { s: sets, r: r1, rpe: 8 },
    { s: sets, r: r1, rpe: 8 },
    { s: sets, r: r1, rpe: 8.5 },
    { s: Math.max(1, Math.round(sets * 0.55)), r: r1, rpe: 6 },
  ];
}

/** Os primeiros exercícios compostos da ficha (até 2) são os principais. */
function mainCount(xs: Resolved[]) {
  let n = 0;
  while (n < Math.min(2, xs.length) && xs[n].compound && !xs[n].cardio) n++;
  return n;
}

const WEEKS: ProgramBase["weeks"] = [
  {
    n: 1,
    theme: "Base",
    rpe: "RPE 7–8",
    note: "Aprenda o movimento e anote todas as cargas. Termine as séries com 2 a 3 repetições sobrando.",
  },
  {
    n: 2,
    theme: "Volume",
    rpe: "RPE 7,5–8",
    note: "Uma série a mais nos exercícios principais. Mesma carga, ou um pouco mais se a semana 1 foi fácil.",
  },
  {
    n: 3,
    theme: "Pico",
    rpe: "RPE 8,5",
    note: "A semana mais dura do bloco: menos repetições e mais carga nos principais.",
  },
  {
    n: 4,
    theme: "Deload",
    rpe: "RPE 6",
    note: "Cerca de metade das séries, com carga confortável. É a semana de recuperar para o próximo bloco.",
  },
];

export const RPE_EXPLAIN =
  "RPE é a nota de esforço da série, de 1 a 10. RPE 7 quer dizer que sobraram 3 repetições; RPE 8, sobraram 2; RPE 6, sobraram 4. Se o dia está ruim, baixe a carga para acertar o RPE; se está ótimo, suba.";

// ---------- montagem ----------
export function generateBase(plan: Plan, targets: Targets): ProgramBase {
  const used = new Set<string>(RETIRED_EXERCISE_IDS);
  const prs = new Map<string, string>();
  const templates = {} as ProgramBase["templates"];

  for (const s of plan.sessions) {
    const xs = s.exercises.map((e) => ({ e, x: resolve(e) })).filter((p) => p.x) as {
      e: PlanExercise;
      x: Resolved;
    }[];
    const nMain = mainCount(xs.map((p) => p.x));
    let n = 0;
    const nextId = () => {
      let id: string;
      do id = `${s.code.toLowerCase()}${++n}`;
      while (used.has(id));
      used.add(id);
      return id;
    };
    const exs: Exercise[] = xs.map(({ e, x }, i) => {
      const main = i < nMain;
      if (x.pr) prs.set(x.pr.key, x.pr.name);
      return {
        id: nextId(),
        name: x.name,
        rest: x.cardio ? restFor(x, main) : (e.rest ?? restFor(x, main)),
        ...(e.note ? { cue: e.note } : {}),
        ...(x.pr ? { pr: x.pr.key } : {}),
        ...(x.uni ? { uni: true } : {}),
        ...(x.cardio ? { cardio: true } : {}),
        w: prescribe(x, main, e.sets, e.reps),
        g: x.g,
        ico: x.ico,
      };
    });
    templates[s.code] = {
      name: s.name,
      title: s.title,
      kind: s.kind,
      cns: s.cns,
      main: exs.slice(0, nMain).length ? exs.slice(0, nMain) : exs.slice(0, 1),
      acc: exs.slice(0, nMain).length ? exs.slice(nMain) : exs.slice(1),
      warmup: WARMUP[s.kind],
      cooldown: ["3 a 5 min de caminhada leve", "Alongue os músculos trabalhados (30 a 45 s cada)"],
    };
  }

  const base: ProgramBase = {
    version: 1,
    weekPattern: plan.weekPattern,
    weeks: WEEKS,
    templates,
    rpeExplain: RPE_EXPLAIN,
    prs: [...prs].map(([key, name]) => ({ key, name })),
    nutrition: nutritionFrom(targets),
    recovery: RECOVERY,
  };
  balanceDeload(base);
  return base;
}

/** Ajusta as séries da semana 4 até ficarem entre 50% e 60% das da semana 3. */
export function balanceDeload(base: ProgramBase) {
  const exs = Object.values(base.templates)
    .flatMap((t) => [...t.main, ...t.acc])
    .filter((e) => !e.cardio);
  for (let guard = 0; guard < 200; guard++) {
    const ratio = weeklySets(base, 3) / weeklySets(base, 2);
    if (ratio > 0.6) {
      const e = exs.filter((x) => x.w[3].s > 1).sort((a, b) => b.w[3].s - a.w[3].s)[0];
      if (!e) break;
      e.w[3].s--;
    } else if (ratio < 0.5) {
      const e = exs.filter((x) => x.w[3].s < x.w[2].s).sort((a, b) => a.w[3].s - b.w[3].s)[0];
      if (!e) break;
      e.w[3].s++;
    } else break;
  }
}

const WARMUP: Record<"upper" | "lower" | "extra", string[]> = {
  upper: [
    "Mobilidade de ombros e escápulas (2 min)",
    "Elástico ou polia leve: rotação externa e face pull (2×15)",
    "2 séries leves no primeiro exercício",
  ],
  lower: [
    "Mobilidade de quadril e tornozelo (2 min)",
    "Ponte de glúteo e caminhada lateral com miniband (2×12)",
    "2 séries leves no primeiro exercício",
  ],
  extra: ["5 min de bicicleta ou esteira leve", "2 séries leves no primeiro exercício"],
};

const RECOVERY: ProgramBase["recovery"] = {
  sleep: "7 a 9 horas por noite. É quando o músculo se recupera.",
  offDay: "Nos dias sem treino: caminhada leve e 10 a 15 min de mobilidade.",
  flows: [
    {
      name: "Mobilidade geral",
      min: 12,
      items: [
        "Gato-camelo e rotação torácica (3 min)",
        "Transição 90/90 de quadril (3 min)",
        "Alongamento de posterior e panturrilha na parede (3 min)",
        "Respiração lenta deitado (3 min)",
      ],
    },
  ],
  deload:
    "Na semana 4 o volume cai para cerca de metade, com carga confortável. O corpo consolida o que ganhou nas três semanas anteriores; não compense com séries ou cardio a mais.",
};

export function nutritionFrom(t: Targets): ProgramBase["nutrition"] {
  const nf = (n: number) => n.toLocaleString("pt-BR");
  return {
    protein: t.p,
    proteinRange: `cerca de ${nf(t.p)} g`,
    kcal: `${nf(t.kcalMin)} a ${nf(t.kcalMax)} kcal por dia`,
    kcalNote:
      "Meta calculada no seu primeiro acesso. Ajuste se você tem um plano de nutricionista.",
    water: t.water,
    waterUnit: "copos de 250 ml",
    steps: `${nf(t.steps)} passos por dia`,
    pre: "1 a 2 horas antes: carboidrato com proteína e pouca gordura (ex.: pão com ovos, iogurte com aveia e fruta).",
    post: "Até 2 horas depois: uma refeição com proteína e carboidrato (ex.: arroz, feijão, frango ou carne e salada).",
    always: [
      "Ovos",
      "Carnes magras e peixe",
      "Iogurte natural",
      "Arroz, feijão, aveia e batata",
      "Frutas e legumes",
    ],
    rarely: ["Refrigerante e sucos adoçados", "Frituras", "Ultraprocessados", "Álcool"],
    targets: { kcal: t.kcal, kcalMin: t.kcalMin, kcalMax: t.kcalMax, p: t.p, c: t.c, g: t.g },
    stepsGoal: t.steps,
    mealsNote: "Sem cardápio fixo: registre o que comer em “Adicionar outro alimento”.",
    meals: [],
  };
}

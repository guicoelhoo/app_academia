// Modelos prontos do montador (públicos e genéricos: não são o plano de ninguém).
// Cada modelo diz que fichas tem e em que dias da semana elas caem para 2 a 6 dias.
// Os exercícios estão em ordem de prioridade: para caber no tempo da pessoa, os últimos saem.
import { estimateMinutes } from "../program/build";
import type { WorkoutCode } from "../program/schema";
import type { Body, Targets } from "../targets";
import { generateBase, type Plan, type PlanSession } from "./generate";

type Item = [key: string, sets: number, reps: string];
type SessionDef = Omit<PlanSession, "exercises" | "code"> & { items: Item[] };
type Pattern = (WorkoutCode | null)[];

export type TemplateDef = {
  id: string;
  name: string;
  desc: string;
  /** Dica para quem escolhe (sugestão, nunca regra). */
  tip: string;
  sessions: Partial<Record<WorkoutCode, SessionDef>>;
  /** Dias da semana (segunda = 0) por quantidade de dias de treino. */
  patterns: Partial<Record<2 | 3 | 4 | 5 | 6, Pattern>>;
};

const _ = null;

export const TEMPLATES: TemplateDef[] = [
  {
    id: "upper-lower",
    name: "Superior / Inferior",
    desc: "Alterna dias de parte de cima e de pernas. Equilibrado e fácil de encaixar na semana.",
    tip: "Escolha comum para quem quer foco em peito, costas e braços sem largar as pernas.",
    sessions: {
      UA: {
        name: "Superior A",
        title: "Superior A: peito, costas e braços",
        kind: "upper",
        cns: "médio",
        items: [
          ["supino-reto-barra", 3, "8"],
          ["remada-curvada", 3, "8"],
          ["supino-inclinado-halter", 3, "10"],
          ["puxada-aberta", 3, "10"],
          ["elevacao-lateral", 3, "12–15"],
          ["rosca-direta", 2, "10–12"],
          ["triceps-corda", 2, "12"],
        ],
      },
      LA: {
        name: "Inferior A",
        title: "Inferior A: quadríceps e panturrilha",
        kind: "lower",
        cns: "alto",
        items: [
          ["agachamento-livre", 3, "6–8"],
          ["leg-press", 3, "10"],
          ["cadeira-extensora", 3, "12"],
          ["mesa-flexora", 3, "12"],
          ["panturrilha-pe", 3, "12–15"],
          ["abdominal-polia", 2, "12–15"],
        ],
      },
      UB: {
        name: "Superior B",
        title: "Superior B: ombro, costas e braços",
        kind: "upper",
        cns: "médio",
        items: [
          ["desenvolvimento-halter", 3, "8–10"],
          ["puxada-supinada", 3, "10"],
          ["supino-maquina", 3, "10"],
          ["remada-baixa", 3, "10"],
          ["crucifixo-invertido", 3, "15"],
          ["triceps-frances", 2, "12"],
          ["rosca-martelo", 2, "12"],
        ],
      },
      LB: {
        name: "Inferior B",
        title: "Inferior B: posterior e glúteo",
        kind: "lower",
        cns: "alto",
        items: [
          ["stiff-halter", 3, "8"],
          ["elevacao-pelvica", 3, "10"],
          ["bulgaro", 2, "8"],
          ["cadeira-flexora", 3, "12"],
          ["panturrilha-sentado", 3, "15"],
          ["prancha", 2, "40 s"],
        ],
      },
      EX: {
        name: "Extra",
        title: "Extra: braços, abdômen e cardio",
        kind: "extra",
        cns: "médio",
        items: [
          ["rosca-alternada", 3, "10"],
          ["triceps-barra-polia", 3, "12"],
          ["elevacao-lateral-polia", 3, "12"],
          ["abdominal-infra", 3, "15"],
          ["esteira-inclinada", 1, "20"],
        ],
      },
    },
    patterns: {
      4: ["UA", "LA", _, "UB", "LB", _, _],
      5: ["UA", "LA", _, "UB", "LB", "EX", _],
    },
  },
  {
    id: "lower-upper-glute",
    name: "Inferior / Superior + glúteo",
    desc: "Dois dias de pernas, dois de parte de cima e um dia só de glúteo.",
    tip: "Escolha comum entre mulheres com foco em glúteo e posterior de coxa.",
    sessions: {
      LA: {
        name: "Inferior A",
        title: "Inferior A: quadríceps e glúteo",
        kind: "lower",
        cns: "alto",
        items: [
          ["agachamento-smith", 3, "8"],
          ["leg-press", 3, "10"],
          ["elevacao-pelvica", 3, "10"],
          ["cadeira-extensora", 3, "12"],
          ["cadeira-adutora", 3, "15"],
        ],
      },
      UA: {
        name: "Superior A",
        title: "Superior A: costas, bíceps e abdômen",
        kind: "upper",
        cns: "médio",
        items: [
          ["puxada-aberta", 3, "10"],
          ["remada-baixa", 3, "10"],
          ["remada-unilateral", 3, "10"],
          ["rosca-alternada", 3, "12"],
          ["prancha", 3, "40 s"],
          ["esteira-inclinada", 1, "15"],
        ],
      },
      LB: {
        name: "Inferior B",
        title: "Inferior B: posterior e glúteo",
        kind: "lower",
        cns: "alto",
        items: [
          ["stiff-halter", 3, "10"],
          ["cadeira-flexora", 3, "12"],
          ["bulgaro", 3, "8"],
          ["abdutora", 3, "15"],
          ["coice-polia", 3, "12"],
        ],
      },
      UB: {
        name: "Superior B",
        title: "Superior B: ombro, peito e tríceps",
        kind: "upper",
        cns: "médio",
        items: [
          ["desenvolvimento-halter", 3, "10"],
          ["elevacao-lateral", 3, "15"],
          ["peck-deck", 3, "12"],
          ["triceps-corda", 3, "12"],
          ["abdominal-polia", 3, "15"],
          ["bike", 1, "15"],
        ],
      },
      EX: {
        name: "Glúteo",
        title: "Só glúteo + condicionamento",
        kind: "extra",
        cns: "médio",
        items: [
          ["elevacao-pelvica", 3, "10"],
          ["step-up", 3, "10"],
          ["extensao-quadril", 3, "12"],
          ["abducao-polia", 3, "15"],
          ["abdutora", 3, "15"],
          ["escada", 1, "12"],
        ],
      },
    },
    patterns: {
      3: ["LA", _, "UA", _, "LB", _, _],
      4: ["LA", "UA", _, "LB", "UB", _, _],
      5: ["LA", "UA", _, "LB", "UB", "EX", _],
    },
  },
  {
    id: "full-body",
    name: "Corpo inteiro",
    desc: "O corpo todo em cada treino. Ótimo para começar ou para quem tem 2 ou 3 dias.",
    tip: "Indicado para iniciantes e para semanas corridas.",
    sessions: {
      UA: {
        name: "Corpo inteiro A",
        title: "Corpo inteiro A",
        kind: "upper",
        cns: "médio",
        items: [
          ["agachamento-goblet", 3, "10"],
          ["supino-reto-halter", 3, "10"],
          ["remada-baixa", 3, "10"],
          ["elevacao-lateral", 2, "12"],
          ["prancha", 2, "30 s"],
        ],
      },
      LA: {
        name: "Corpo inteiro B",
        title: "Corpo inteiro B",
        kind: "upper",
        cns: "médio",
        items: [
          ["leg-press", 3, "10"],
          ["puxada-aberta", 3, "10"],
          ["desenvolvimento-maquina", 3, "10"],
          ["mesa-flexora", 2, "12"],
          ["abdominal-crunch", 2, "15"],
        ],
      },
      UB: {
        name: "Corpo inteiro C",
        title: "Corpo inteiro C",
        kind: "upper",
        cns: "médio",
        items: [
          ["stiff-halter", 3, "10"],
          ["supino-maquina", 3, "10"],
          ["remada-maquina", 3, "10"],
          ["cadeira-extensora", 2, "12"],
          ["rosca-martelo", 2, "12"],
          ["triceps-corda", 2, "12"],
        ],
      },
    },
    patterns: {
      2: ["UA", _, _, "LA", _, _, _],
      3: ["UA", _, "LA", _, "UB", _, _],
    },
  },
  {
    id: "abc",
    name: "ABC",
    desc: "Divisão clássica: A peito, ombro e tríceps; B costas e bíceps; C pernas.",
    tip: "Escolha comum para quem treina 3, 5 ou 6 dias e gosta de um grupo por dia.",
    sessions: {
      UA: {
        name: "A",
        title: "A: peito, ombro e tríceps",
        kind: "upper",
        cns: "médio",
        items: [
          ["supino-reto-barra", 3, "8"],
          ["supino-inclinado-halter", 3, "10"],
          ["desenvolvimento-halter", 3, "10"],
          ["elevacao-lateral", 3, "12"],
          ["triceps-corda", 3, "12"],
          ["crossover", 2, "12"],
          ["triceps-frances", 2, "12"],
        ],
      },
      UB: {
        name: "B",
        title: "B: costas e bíceps",
        kind: "upper",
        cns: "médio",
        items: [
          ["puxada-aberta", 3, "10"],
          ["remada-curvada", 3, "8"],
          ["remada-unilateral", 3, "10"],
          ["rosca-direta", 3, "10"],
          ["pulldown-braco-reto", 2, "12"],
          ["rosca-martelo", 2, "12"],
        ],
      },
      LA: {
        name: "C",
        title: "C: pernas",
        kind: "lower",
        cns: "alto",
        items: [
          ["agachamento-livre", 3, "8"],
          ["leg-press", 3, "10"],
          ["stiff-halter", 3, "10"],
          ["cadeira-extensora", 3, "12"],
          ["mesa-flexora", 3, "12"],
          ["panturrilha-pe", 3, "15"],
          ["abdominal-polia", 2, "15"],
        ],
      },
    },
    patterns: {
      3: ["UA", _, "UB", _, "LA", _, _],
      5: ["UA", "UB", "LA", _, "UA", "UB", _],
      6: ["UA", "UB", "LA", "UA", "UB", "LA", _],
    },
  },
];

export const TEMPLATE = Object.fromEntries(TEMPLATES.map((t) => [t.id, t])) as Record<
  string,
  TemplateDef
>;

/** Padrão de dias do modelo; se não houver para essa quantidade, o mais próximo. */
export function patternFor(t: TemplateDef, days: number): Pattern {
  const ks = (Object.keys(t.patterns).map(Number) as (2 | 3 | 4 | 5 | 6)[]).sort(
    (a, b) => Math.abs(a - days) - Math.abs(b - days) || a - b,
  );
  return t.patterns[ks[0]]!;
}

/** Modelo sugerido primeiro, pelas respostas do primeiro acesso. */
export function suggestTemplate(b: Pick<Body, "sex" | "level" | "days">): string {
  if (b.days <= 2 || (b.days === 3 && b.level === "beginner")) return "full-body";
  if (b.sex === "f" && b.days <= 5) return "lower-upper-glute";
  if (b.days >= 6 || b.days === 3) return "abc";
  return "upper-lower";
}

/** Monta o plano do modelo para essa quantidade de dias, cortando acessórios para caber no tempo. */
export function planFromTemplate(
  id: string,
  days: number,
  sessionMin: number,
  targets: Targets,
): Plan {
  const t = TEMPLATE[id];
  const weekPattern = patternFor(t, days);
  const codes = [...new Set(weekPattern.filter((c): c is WorkoutCode => !!c))];
  const sessions: PlanSession[] = codes.map((code) => {
    const d = t.sessions[code]!;
    return {
      code,
      name: d.name,
      title: d.title,
      kind: d.kind,
      cns: d.cns,
      exercises: d.items.map(([key, sets, reps]) => ({ key, sets, reps })),
    };
  });
  const plan: Plan = { templateId: id, weekPattern, sessions };
  // Corta do fim até caber (mínimo de 3 exercícios por ficha).
  for (const s of plan.sessions) {
    const fits = () => {
      const base = generateBase(
        { ...plan, sessions: [s], weekPattern: [s.code, _, _, _, _, _, _] },
        targets,
      );
      const tpl = base.templates[s.code]!;
      return Math.max(...[0, 1, 2, 3].map((wk) => estimateMinutes(tpl, wk))) <= sessionMin;
    };
    while (s.exercises.length > 3 && !fits()) s.exercises.pop();
    // Ainda não coube: acessórios com 2 séries, do último para o primeiro.
    for (const e of [...s.exercises.slice(1)].reverse()) {
      if (fits()) break;
      if (e.sets > 2) e.sets = 2;
    }
  }
  return plan;
}

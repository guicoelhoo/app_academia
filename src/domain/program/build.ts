// Monta o PROGRAM completo (fichas + perfil do atleta) e aplica as regras inegociáveis.
// Porte de est_minutes/sets_of e dos asserts de legacy/build_program.py.
import {
  RETIRED_EXERCISE_IDS,
  athleteProfileSchema,
  programBaseSchema,
  programSchema,
  type AthleteProfile,
  type Program,
  type ProgramBase,
  type WorkoutCode,
} from "./schema";

type BaseTemplate = ProgramBase["templates"][WorkoutCode];

/** Descanso em segundos como o gerador original: em faixas ("2–3 min") usa o maior valor. */
export function restSecondsForEstimate(rest: string): number {
  const nums = rest.match(/[0-9]+/g);
  if (!nums) return 0;
  const v = rest.includes("–") ? Number(nums[nums.length - 1]) : Number(nums[0]);
  return rest.includes("min") ? v * 60 : v;
}

/** Minutos estimados da sessão na semana `wk` (0..3), incluindo aquecimento e desaquecimento. */
export function estimateMinutes(t: BaseTemplate, wk: number): number {
  if (t.plannedMinutes) return t.plannedMinutes[wk];
  let tot = 8 + (t.kind === "extra" ? 5 : t.kind === "upper" ? 12 : 7);
  for (const e of [...t.main, ...t.acc]) {
    const w = e.w[wk];
    if (e.cardio) {
      tot += Number(w.r.match(/[0-9]+/)?.[0] ?? 0);
      continue;
    }
    const work = w.r.includes("por") ? 80 : 40;
    const n = w.s + (w.xl ?? 0);
    tot += (n * (work + restSecondsForEstimate(e.rest))) / 60 + 1.5;
  }
  // Python round() arredonda .5 para o par; os valores reais nunca caem em .5 exato.
  return Math.round(tot);
}

export function setsOf(t: BaseTemplate, wk: number): number {
  return [...t.main, ...t.acc].reduce((a, e) => a + e.w[wk].s + (e.w[wk].xl ?? 0), 0);
}

export function weeklySets(base: ProgramBase, wk: number): number {
  return base.weekPattern.reduce((a, c) => a + (c ? setsOf(base.templates[c], wk) : 0), 0);
}

/**
 * `soft`: regras de prescrição (tempo da sessão, tamanho do deload, alta demanda em dias seguidos).
 * Um plano escrito por treinador (ex.: vindo de PDF) entra fiel e elas viram aviso.
 */
export type ProgramCheck = { ok: boolean; errors: string[]; soft: string[] };

/** Regras do programa (seção 4 do contexto). */
export function checkProgram(base: ProgramBase, sessionMin = 75): ProgramCheck {
  const errors: string[] = [];
  const soft: string[] = [];
  const codes = Object.keys(base.templates) as WorkoutCode[];

  for (const c of codes) {
    const t = base.templates[c];
    for (let wk = 0; wk < 4; wk++) {
      const m = estimateMinutes(t, wk);
      if (m > sessionMin) soft.push(`${c} semana ${wk + 1}: ${m} min passa de ${sessionMin}`);
    }
    for (const e of [...t.main, ...t.acc]) {
      if (RETIRED_EXERCISE_IDS.includes(e.id)) errors.push(`${c}: id aposentado ${e.id}`);
    }
  }

  const ids = codes.flatMap((c) =>
    [...base.templates[c].main, ...base.templates[c].acc].map((e) => e.id),
  );
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length) errors.push(`ids repetidos: ${[...new Set(dup)].join(", ")}`);

  // Deload validado pelo total da semana (decisão de 30/11/2026).
  const s3 = weeklySets(base, 2),
    s4 = weeklySets(base, 3);
  const ratio = s4 / s3;
  if (ratio < 0.5 || ratio > 0.6)
    soft.push(`deload com ${Math.round(ratio * 100)}% da semana 3 (precisa de 50 a 60%)`);

  // Nunca dois treinos de alta demanda seguidos, inclusive na virada domingo → segunda.
  const cns = base.weekPattern.map((c) => (c ? base.templates[c].cns : null));
  for (let i = 0; i < 7; i++) {
    if (cns[i] === "alto" && cns[(i + 1) % 7] === "alto")
      soft.push(`dois treinos de alta demanda seguidos (dias ${i} e ${(i + 1) % 7})`);
  }

  for (const p of base.prs) {
    const used = codes.some((c) =>
      [...base.templates[c].main, ...base.templates[c].acc].some((e) => e.pr === p.key),
    );
    if (!used) errors.push(`recorde ${p.key} sem exercício`);
  }

  return { ok: errors.length + soft.length === 0, errors: [...errors, ...soft], soft };
}

/**
 * Junta fichas e perfil, calcula os minutos e valida tudo. Lança erro se alguma regra falhar.
 * Com `faithful` (plano do treinador), as regras de prescrição só avisam: veja `checkProgram`.
 */
export function buildProgram(
  baseIn: unknown,
  profileIn: unknown,
  opts: { faithful?: boolean } = {},
): Program {
  const base = programBaseSchema.parse(baseIn);
  const profile: AthleteProfile = athleteProfileSchema.parse(profileIn);

  const check = checkProgram(base, profile.athlete.sessionMin);
  const blocking = opts.faithful
    ? check.errors.filter((e) => !check.soft.includes(e))
    : check.errors;
  if (blocking.length) throw new Error("Programa inválido:\n- " + blocking.join("\n- "));

  const templates = Object.fromEntries(
    (Object.keys(base.templates) as WorkoutCode[]).map((c) => {
      const t = base.templates[c];
      return [c, { ...t, minutes: [0, 1, 2, 3].map((wk) => estimateMinutes(t, wk)) }];
    }),
  );

  const prs = base.prs.map((p) => {
    const start = profile.prs.find((x) => x.key === p.key);
    return start ? { ...p, ...start } : { ...p, w: null };
  });

  return programSchema.parse({
    ...base,
    name: profile.name,
    subtitle: profile.subtitle,
    startDate: profile.startDate,
    athlete: profile.athlete,
    templates,
    prs,
  });
}

import { describe, expect, it } from "vitest";
import { checkProgram, weeklySets } from "../program/build";
import { programSchema, RETIRED_EXERCISE_IDS } from "../program/schema";
import { suggestTargets, type Body } from "../targets";
import { composeProgram } from "./compose";
import { generateBase, peakReps, planSchema } from "./generate";
import { LIBRARY, searchLibrary } from "./library";
import { TEMPLATES, planFromTemplate, suggestTemplate } from "./templates";

const body: Body = {
  sex: "m",
  age: 30,
  heightCm: 178,
  weightKg: 80,
  goal: "cut",
  level: "intermediate",
  days: 4,
  sessionMin: 60,
};
const targets = suggestTargets(body);

describe("biblioteca", () => {
  it("chaves únicas e todos os exercícios dos modelos existem", () => {
    const keys = LIBRARY.map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(LIBRARY.length).toBeGreaterThanOrEqual(100);
    for (const t of TEMPLATES)
      for (const s of Object.values(t.sessions))
        for (const [k] of s!.items) expect(keys, `${t.id}: ${k}`).toContain(k);
  });

  it("busca ignora acento e maiúscula", () => {
    expect(searchLibrary("GLUTEO").length).toBeGreaterThan(5);
    expect(searchLibrary("triceps corda").map((e) => e.key)).toContain("triceps-corda");
  });
});

describe("progressão", () => {
  it("reps de pico nos principais", () => {
    expect(peakReps("8")).toBe("6–8");
    expect(peakReps("8–10")).toBe("6–8");
    expect(peakReps("40 s")).toBe("40 s");
  });
});

describe("todo modelo × dias × duração passa nas regras do app", () => {
  for (const t of TEMPLATES)
    for (const days of [2, 3, 4, 5, 6])
      for (const sessionMin of [30, 45, 60, 75, 90])
        it(`${t.id}, ${days} dias, ${sessionMin} min`, () => {
          const plan = planFromTemplate(t.id, days, sessionMin, targets);
          expect(planSchema.safeParse(plan).success).toBe(true);
          const base = generateBase(plan, targets);
          const check = checkProgram(base, sessionMin);
          const hard = check.errors.filter((e) => !check.soft.includes(e));
          expect(hard).toEqual([]);
          // Tempo só pode estourar em sessões curtas (30 e 45 min): a estimativa conta um
          // aquecimento longo; o app mostra como aviso.
          const soft = check.soft.filter((e) => !(sessionMin <= 45 && /min passa/.test(e)));
          expect(soft).toEqual([]);
          const ratio = weeklySets(base, 3) / weeklySets(base, 2);
          expect(ratio).toBeGreaterThanOrEqual(0.5);
          expect(ratio).toBeLessThanOrEqual(0.6);
          const ids = Object.values(base.templates).flatMap((x) =>
            [...x.main, ...x.acc].map((e) => e.id),
          );
          expect(new Set(ids).size).toBe(ids.length);
          expect(ids.some((id) => RETIRED_EXERCISE_IDS.includes(id))).toBe(false);
        });
});

describe("programa completo", () => {
  it("passa no schema e leva metas, recordes e dados do primeiro acesso", () => {
    const plan = planFromTemplate("upper-lower", 4, 60, targets);
    const { program, warnings } = composeProgram({
      plan,
      onboarding: { body, targets },
      name: "Pessoa Teste",
      startDate: "2026-12-07",
      today: "2026-12-02",
    });
    expect(programSchema.safeParse(program).success).toBe(true);
    expect(warnings).toEqual([]);
    expect(program.nutrition.targets.kcal).toBe(targets.kcal);
    expect(program.athlete.startWeight).toBe(80);
    expect(program.athlete.days).toBe("Seg, Ter, Qui, Sex");
    expect(program.prs.map((p) => p.key)).toContain("squat");
  });

  it("exercício próprio entra; exercício desconhecido da biblioteca é ignorado", () => {
    const plan = planFromTemplate("full-body", 2, 60, targets);
    plan.sessions[0].exercises.push(
      { custom: { name: "Meu exercício", g: "Bíceps", equip: "halter" }, sets: 3, reps: "12" },
      { key: "nao-existe", sets: 3, reps: "10" },
    );
    const base = generateBase(plan, targets);
    const names = [...base.templates.UA!.main, ...base.templates.UA!.acc].map((e) => e.name);
    expect(names).toContain("Meu exercício");
    expect(names.length).toBe(plan.sessions[0].exercises.length - 1);
  });

  it("sugere o modelo pelo perfil", () => {
    expect(suggestTemplate({ sex: "f", level: "intermediate", days: 5 })).toBe("lower-upper-glute");
    expect(suggestTemplate({ sex: "m", level: "beginner", days: 3 })).toBe("full-body");
    expect(suggestTemplate({ sex: "m", level: "advanced", days: 4 })).toBe("upper-lower");
    expect(suggestTemplate({ sex: "x", level: "intermediate", days: 6 })).toBe("abc");
  });
});

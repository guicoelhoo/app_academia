import { describe, expect, it } from "vitest";
import { composeProgram } from "../builder/compose";
import { generateBase, planSchema } from "../builder/generate";
import { LIBRARY } from "../builder/library";
import { addDays } from "../dates";
import { convertLoad } from "../nextBlock";
import { exerciseList, firstReps, repsNumber, setReps } from "../program/calendar";
import { repsFactor, topSets } from "../reps";
import { buildSchedule } from "../schedule";
import { suggestTargets, type Body } from "../targets";
import { flat, matchExercise } from "./match";
import { parseWorkoutText } from "./parse";
import { NO_IMPORT, onlyScheduled, planFromImport, reviewImport, weekFor } from "./plan";

const one = (line: string) => parseWorkoutText(`Treino A\n${line}`).sheets[0]?.exercises[0];
const body: Body = {
  sex: "f",
  age: 30,
  heightCm: 165,
  weightKg: 62,
  goal: "cut",
  level: "intermediate",
  days: 4,
  sessionMin: 60,
};
const targets = suggestTargets(body);
const planOf = (text: string, days = 4) =>
  planFromImport(reviewImport(parseWorkoutText(text), NO_IMPORT), days);

describe("reconhecer o exercício", () => {
  it("todo nome da biblioteca volta para ele mesmo", () => {
    for (const e of LIBRARY)
      expect(matchExercise(e.name), e.name).toEqual({ key: e.key, sure: true });
  });

  it.each([
    ["Pulley frente", "puxada-aberta"],
    ["Voador", "peck-deck"],
    ["LEG 45º", "leg-press"],
    ["Cad. Extensora", "cadeira-extensora"],
    ["Supino incl. c/ halteres", "supino-inclinado-halter"],
    ["Hip Thrust", "elevacao-pelvica"],
    ["Tríceps na polia c/ corda", "triceps-corda"],
    ["agachamnto livre", "agachamento-livre"],
  ])("%s", (name, key) => expect(matchExercise(name)).toEqual({ key, sure: true }));

  it("variação que o app não tem vira palpite, não certeza", () => {
    expect(matchExercise("Leg press unilateral")).toEqual({ key: "leg-press", sure: false });
    expect(matchExercise("Agachamento búlgaro no Smith")?.sure).toBe(false);
  });

  it("nome desconhecido não é forçado", () => {
    expect(matchExercise("Movimento secreto do professor")).toBeNull();
    expect(matchExercise("Máquina")).toBeNull();
  });

  it("tirar o acento não muda o tamanho do texto", () => {
    const s = "Elevação pélvica 45º ½ İ ﬁ";
    expect(flat(s).length).toBe(s.normalize("NFC").length);
  });
});

describe("séries, repetições e descanso", () => {
  it.each([
    ["Supino reto 4x10", 4, "10"],
    ["Supino reto - 3 x 8-12", 3, "8–12"],
    ["Supino reto 3x 8 a 12 reps", 3, "8–12"],
    ["Supino reto: 4 séries de 12 repetições", 4, "12"],
    ["4x10 Supino reto", 4, "10"],
    ["Supino reto 12/10/8/6", 4, "12/10/8/6"],
    ["Supino reto 4x12/10/8/6", 4, "12/10/8/6"],
    ["Supino reto 3x até a falha", 3, "até a falha"],
    ["Supino reto 4x8/10", 4, "8–10"],
    ["Prancha 3x30s", 3, "30 s"],
    ["Supino reto\t4\t10", 4, "10"],
    ["Esteira 20 min", 1, "20 min"],
    ["Afundo 3x12 cada perna", 3, "12 por lado"],
  ])("%s", (line, sets, reps) => expect(one(line)).toMatchObject({ sets, reps }));

  it("carga, descanso e observação saem do nome", () => {
    expect(one("3) Rosca direta 3x12 20kg descanso 60s (drop-set na última)")).toMatchObject({
      name: "Rosca direta",
      kg: 20,
      rest: "60 s",
      note: "Drop-set na última",
    });
    expect(one("Leg press 4x15 1'30\"")).toMatchObject({ rest: "90 s" });
  });

  it("o 45 do leg press não é repetição nem carga", () => {
    expect(one("Leg press 45 4x12")).toMatchObject({ name: "Leg press 45", sets: 4, reps: "12" });
  });
});

describe("separar as fichas", () => {
  it("letras, negrito do WhatsApp e recados", () => {
    const r = parseWorkoutText(
      "*TREINO A - Peito* 💪\n1. Supino reto 4x10\n*Treino B: Costas*\nRemada baixa 3x12\nBeba água!",
    );
    expect(r.sheets.map((s) => [s.name, s.title, s.exercises.length])).toEqual([
      ["Treino A", "Treino A: Peito", 1],
      ["Treino B", "Treino B: Costas", 1],
    ]);
    expect(r.ignored).toEqual(["Beba água!"]);
  });

  it("dias da semana, com o nome na mesma linha ou na de baixo", () => {
    const r = parseWorkoutText(
      "Segunda-feira: Pernas\nLeg press 3x10\nQuarta: descanso\nSeg e Qui\nTreino A\nStiff 3x10",
    );
    expect(r.sheets.map((s) => [s.name, s.days])).toEqual([
      ["Pernas", [0]],
      ["Treino A", [0, 3]],
    ]);
  });

  it("grupo no meio da ficha é subtítulo", () => {
    const r = parseWorkoutText("Treino A\nPeito\nSupino reto 3x10\nTríceps\nTríceps corda 3x10");
    expect(r.sheets).toHaveLength(1);
    expect(r.sheets[0].exercises).toHaveLength(2);
  });

  it("bi-set vira dois exercícios, um avisando do outro", () => {
    const xs = parseWorkoutText("Rosca direta + tríceps corda 3x12").sheets[0].exercises;
    expect(xs.map((x) => [x.match?.key, x.sets, x.reps])).toEqual([
      ["rosca-direta", 3, "12"],
      ["triceps-corda", 3, "12"],
    ]);
    expect(xs[0].note).toMatch(/^Em sequência com Tríceps corda/);
  });

  it("tabela com cabeçalho e séries na linha de baixo", () => {
    const t = parseWorkoutText(
      "Exercício\tSéries\tRepetições\tCarga\tIntervalo\nSupino reto\t4\t10 a 12\t30\t60",
    ).sheets[0].exercises[0];
    expect(t).toMatchObject({ sets: 4, reps: "10–12", kg: 30, rest: "60 s" });
    expect(parseWorkoutText("Supino reto\n4x8").sheets[0].exercises[0]).toMatchObject({
      sets: 4,
      reps: "8",
    });
  });

  it.each([
    [
      "A\nSupino reto 4 10\nLeg press 45 4 12\nB\nStiff 3 10",
      [["supino-reto-barra", "leg-press"], ["stiff-barra"]],
    ],
    ["Supino reto\t4\t10\nLeg press 45\t4\t12", [["supino-reto-barra", "leg-press"]]],
    ["Treino A\nLeg press\n4x12\nMesa flexora\n3x12", [["leg-press", "mesa-flexora"]]],
    [
      "Treino A\nMesa flexora\n3x12\nPanturrilha\n4x15\nAbdominal\n3x15",
      [["mesa-flexora", "panturrilha-pe", "abdominal-polia"]],
    ],
    [
      "Pull over\nSupino reto\nLeg press unilateral\nTodos 3x12",
      [["pullover", "supino-reto-barra", "leg-press"]],
    ],
  ])("exercício não vira título de ficha: %j", (text, keys) => {
    const r = parseWorkoutText(text);
    expect(r.sheets.map((s) => s.exercises.map((x) => x.match?.key))).toEqual(keys);
    for (const x of r.sheets.flatMap((s) => s.exercises)) expect(x.sets).toBeGreaterThan(2);
  });

  it("Push, Pull e Legs continuam títulos", () => {
    const r = parseWorkoutText(
      "Push\nSupino reto 3x8\nPull\nRemada baixa 3x8\nLegs\nLeg press 3x8",
    );
    expect(r.sheets.map((s) => s.name)).toEqual(["Push", "Pull", "Legs"]);
  });

  it("nenhuma linha some: ou foi usada, ou aparece como não usada", () => {
    const text = `Treino do mês
Segunda: Peito
Supino reto 4x10
Tríceps
Tríceps corda
3x12
Panturrilha
Terça: descanso
Upper
Lower
Leg press
Leg press 45 4 12
Série: 4x12
Rosca direta + rosca martelo 3x10
Quarta
Abdominal
Treino Z
Alongar bastante
12
Treino C
Nada aqui`;
    const r = parseWorkoutText(text);
    const seen = [
      ...r.ignored,
      ...r.sheets.flatMap((s) => [...s.heads, ...s.exercises.map((x) => x.raw)]),
    ].join("\n");
    for (const l of text.split("\n")) expect(seen, l).toContain(l);
  });

  it("texto sem treino não inventa nada", () => {
    expect(parseWorkoutText("Oi, tudo bem? Amanhã te mando o treino.").sheets).toEqual([]);
    expect(parseWorkoutText("").sheets).toEqual([]);
  });
});

const ABCDE = `Treino A: Peito
Supino reto 4x10
Treino B: Costas
Puxada frente 4x10
Treino C: Pernas
Agachamento livre 4x12/10/8/6
Treino D: Ombros
Desenvolvimento com halteres 4x10
Treino E: Braços
Rosca direta 3x12
Pose do guerreiro 3x12`;

describe("virar um treino do app", () => {
  it("cinco fichas são cinco treinos principais: faltar não apaga nenhum", () => {
    const read = parseWorkoutText(ABCDE);
    const open = reviewImport(read, NO_IMPORT);
    expect(open.problems).toEqual(["Falta dizer qual é 1 exercício."]);
    const plan = planFromImport(
      reviewImport(read, { ...NO_IMPORT, rows: { "4.1": { own: "Bíceps" } } }),
      3,
    );
    expect(planSchema.safeParse(plan).success).toBe(true);
    expect(new Set(plan.sessions.map((s) => s.code)).size).toBe(5);
    expect(plan.weekPattern).not.toContain("EX");
    expect(plan.weekPattern.filter(Boolean)).toHaveLength(5);

    const start = "2026-12-28";
    const { program } = composeProgram({
      plan,
      onboarding: { body, targets },
      name: "Pessoa",
      startDate: start,
      today: start,
    });
    expect(program.athlete.split).toBe("Ficha importada");
    const today = addDays(start, 9);
    const s = buildSchedule({ program, sessions: {}, start, today, makeup: null });
    expect(s.pending).toHaveLength(20);
    const legs = plan.sessions[2].code;
    expect(exerciseList(program, legs, 2)[0].p.r).toBe("12/10/8/6");
  });

  it("na pirâmide, cada série tem as suas repetições e a carga vale para a mais pesada", () => {
    const p = { s: 4, r: "12/10/8/6", rpe: 8 };
    expect([1, 2, 3, 4, 5].map((n) => setReps(p, `ua1-${n}`))).toEqual([12, 10, 8, 6, 6]);
    expect([repsNumber(p), firstReps(p)]).toEqual([6, 12]);
    // Mesma carga nas 4 séries: seguir a ficha não muda nada, e faltar nunca sobe a carga.
    const plan = planOf("Supino reto 4x12/10/8/6");
    const { program } = composeProgram({
      plan,
      onboarding: { body, targets },
      name: "Pessoa",
      startDate: "2026-12-28",
      today: "2026-12-28",
    });
    const e = exerciseList(program, "UA", 0)[0];
    const factor = (reps: number[]) => {
      const weights: Record<string, string> = {};
      reps.forEach((n, i) => {
        weights[`${e.id}-${i + 1}`] = "60";
        weights[`rep:${e.id}-${i + 1}`] = String(n);
      });
      return repsFactor(e.p, topSets({ weights, checked: {} }, e)!.reps);
    };
    expect(factor([12, 10, 8, 6])).toBe(1);
    expect(factor([12, 10, 8, 5])).toBe(1);
    expect(factor([10, 8, 6, 4])).toBeLessThan(1);
    // 60 kg nas 6 da última série, como pedido: não é motivo para baixar a carga.
    expect(repsFactor(p, 6)).toBe(1);
    // Para começar o bloco, uma carga que dê para as 12 da primeira.
    expect(convertLoad(60, p, p)).toBeLessThan(60);
    expect(convertLoad(60, { ...p, r: "8" }, { ...p, r: "8" })).toBe(60);
  });

  it("descanso, observação e carga da ficha aparecem no treino", () => {
    const plan = planOf("Supino reto 3x10 40kg descanso 90s (pausa embaixo)");
    const e = generateBase(plan, targets).templates.UA.main[0];
    expect(e.rest).toBe("90 s");
    expect(e.cue).toBe("Carga da ficha: 40 kg. Pausa embaixo");
  });

  it("completa o que falta e diz o que mudou", () => {
    const [a, b, c] = reviewImport(
      parseWorkoutText("Treino A\nSupino reto\nStiff 10x10\nBike"),
      NO_IMPORT,
    ).sheets[0].rows;
    expect(a.exercise).toMatchObject({ sets: 3, reps: "10" });
    expect(a.changes).toHaveLength(1);
    expect(b.exercise!.sets).toBe(8);
    expect(b.changes[0]).toMatch(/10 séries/);
    expect(c.exercise).toMatchObject({ key: "bike", sets: 1, reps: "15" });
  });

  it("passar dos limites avisa em vez de cortar", () => {
    const many = Array.from({ length: 13 }, () => "Supino reto 3x10").join("\n");
    expect(reviewImport(parseWorkoutText(many), NO_IMPORT).problems[0]).toMatch(/13 exercícios/);
    const seven = [..."ABCDEFG"].map((l) => `Treino ${l}\nSupino reto 3x10`).join("\n");
    const read = parseWorkoutText(seven);
    expect(reviewImport(read, NO_IMPORT).problems[0]).toMatch(/até 6 fichas/);
    expect(reviewImport(read, { ...NO_IMPORT, sheets: { "6": { off: true } } }).problems).toEqual(
      [],
    );
  });

  it("distribui a semana", () => {
    const abc = (["UA", "UB", "LA"] as const).map((code) => ({ code, days: [] as number[] }));
    expect(weekFor(abc, 5)).toEqual(["UA", "UB", "LA", null, "UA", "UB", null]);
    expect(weekFor(abc, 2)).toEqual(["UA", null, "UB", null, "LA", null, null]);
    expect(
      weekFor(
        [
          { code: "UA", days: [1] },
          { code: "UB", days: [] },
        ],
        4,
      ),
    ).toEqual(["UB", "UA", null, null, null, null, null]);
  });

  it("ficha sem dia fica de fora ao salvar", () => {
    const plan = planOf("Treino A\nSupino reto 3x10\nTreino B\nRemada baixa 3x10", 2);
    const cut = onlyScheduled({ ...plan, weekPattern: ["UA", ...Array(6).fill(null)] });
    expect(cut.sessions.map((s) => s.name)).toEqual(["Treino A"]);
    expect(planSchema.safeParse(cut).success).toBe(true);
  });
});

import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generateBase } from "./builder/generate";
import { planFromTemplate, TEMPLATES } from "./builder/templates";
import { howTo, itemText, lightSets, lightSetsTarget, MOVE_IDS, splitText } from "./howTo";
import { programImages } from "./illustrations";
import { warmupText } from "./loads";
import { modelPoster, WARMUP_MODEL } from "./models3d";
import type { ProgramBase } from "./program/schema";
import { suggestTargets, type Body } from "./targets";
import { program } from "./test-fixtures";

const ids = (text: string, groups?: Parameters<typeof howTo>[1]) =>
  howTo(text, groups).map((m) => m.id);

const body: Body = {
  sex: "m",
  age: 30,
  heightCm: 178,
  weightKg: 80,
  goal: "cut",
  level: "beginner",
  days: 4,
  sessionMin: 60,
};
const targets = suggestTargets(body);
const itemsOf = (p: Pick<ProgramBase, "templates" | "recovery">) => [
  ...new Set([
    ...Object.values(p.templates).flatMap((t) => [...t.warmup, ...t.cooldown]),
    ...p.recovery.flows.flatMap((f) => f.items),
  ]),
];

describe("como fazer", () => {
  it("fichas do app: tudo tem explicação, menos caminhada, bike e remo", () => {
    const all = new Set([
      ...itemsOf(program),
      ...TEMPLATES.flatMap((t) =>
        [2, 3, 4, 5, 6].flatMap((n) =>
          itemsOf(generateBase(planFromTemplate(t.id, n, 60, targets), targets)),
        ),
      ),
    ]);
    const plain = [...all].filter((x) => !lightSets(x) && !howTo(x, ["Peito"]).length);
    expect(plain.sort()).toEqual([
      "10 min de cardio leve: esteira inclinada ou bike (zona 2)",
      "3 a 5 min de caminhada leve",
      "3 min de bike leve",
      "3 min de caminhada desacelerando",
      "3 min de remo ergômetro ou bike leve",
      "5 min de bicicleta ou esteira leve",
      "5 min de caminhada leve",
      "5 min de esteira caminhando",
    ]);
  });
  it.each([
    ["Mobilidade de ombros e escápulas (2 min)", "bracos escapulas"],
    ["Elástico ou polia leve: rotação externa e face pull (2×15)", "rotacao-externa face-pull"],
    ["Mobilidade de quadril e tornozelo (2 min)", "90-90 tornozelo"],
    ["Ponte de glúteo e caminhada lateral com miniband (2×12)", "ponte miniband"],
    ["Gato-camelo e rotação torácica (3 min)", "gato-camelo rotacao-toracica"],
    ["Alongamento de posterior e panturrilha na parede (3 min)", "posterior panturrilha"],
    ["Mobilidade de tornozelo na parede: 8 por lado", "tornozelo"],
    ["Extensão de tronco no chão (cobra): 30 s", "cobra"],
    ["Pombo no banco: 30 s por lado", "gluteo-banco"],
    ["Pombo no chão: 1 min por lado", "gluteo-chao"],
    // A mesma palavra, em movimentos diferentes.
    ["Alongamento de glúteo", "gluteo-deitado"],
    ["Alongamento de tríceps", "triceps"],
    ["Tríceps leve (15)", "triceps-leve"],
    ["Alongamento de ombros", "ombro"],
    ["Rotação externa de ombro", "rotacao-externa"],
    ["5 min de caminhada", ""],
  ])("%s", (text, want) => {
    expect(ids(text).join(" ")).toBe(want);
  });
  it("músculos trabalhados: um alongamento por músculo do dia, no máximo 4", () => {
    const text = "Alongue os músculos trabalhados (30 a 45 s cada)";
    expect(ids(text, ["Peito", "Cardio", "Tríceps"])).toEqual(["peito", "triceps"]);
    expect(ids(text, ["Peito", "Costas", "Ombros", "Bíceps", "Tríceps"])).toHaveLength(4);
  });
  it("o nome difícil vira o apelido, embaixo do que o movimento é", () => {
    expect(itemText("Pombo no banco: 30 s por lado")).toEqual({
      label: "Alongamento de glúteo no banco",
      sub: "Pombo no banco, 30 s por lado",
    });
    expect(itemText("Transição 90/90 de quadril (3 min)").sub).toBe(
      "Transição 90/90 de quadril, 3 min",
    );
    expect(itemText("Ponte de glúteo: 12")).toEqual({ label: "Ponte de glúteo: 12" });
    expect(itemText("Gato-camelo e rotação torácica (3 min)").sub).toBeUndefined();
  });
  it("divide o tempo só quando ele é do item inteiro", () => {
    expect(splitText("Gato-camelo e rotação torácica (3 min)", 2)).toBeTruthy();
    expect(splitText("Peito e costas (1 min por lado)", 2)).toBeNull();
    expect(splitText("Ponte de glúteo: 2 min", 1)).toBeNull();
  });
  it("todo modelo é de um movimento que existe, e a capa vai para o aparelho", () => {
    for (const id of Object.keys(WARMUP_MODEL)) expect(MOVE_IDS).toContain(id);
    const images = programImages(program, "female");
    expect(images).toContain(modelPoster("glute-bridge", "female"));
    expect(images).toContain(modelPoster("dead-hang", "female")); // mobilidade das folgas
    for (const src of images) expect(existsSync(`public${src}`), src).toBe(true);
  });
});

describe("séries leves antes do exercício", () => {
  it("reconhece a do primeiro e a de um exercício citado", () => {
    expect(lightSets("2 séries leves no primeiro exercício")).toEqual({ name: null, plan: null });
    expect(lightSets("Aproximação no 1º exercício: 50% × 8, depois 70% × 5")).toEqual({
      name: null,
      plan: {
        bar: null,
        steps: [
          [0.5, 8],
          [0.7, 5],
        ],
      },
    });
    expect(lightSets("Stiff: 2 séries leves de aquecimento")).toEqual({
      name: "Stiff",
      plan: null,
    });
    expect(lightSets("Ponte de glúteo: 2 × 15")).toBeNull();
  });
  it("citado: só o exercício com aquele nome", () => {
    const exs = [{ name: "Bike", cardio: true }, { name: "Leg press 45°" }, { name: "Stiff" }];
    expect(lightSetsTarget(null, exs)?.name).toBe("Leg press 45°");
    expect(lightSetsTarget("Stiff", exs)?.name).toBe("Stiff");
    expect(lightSetsTarget("Supino", exs)).toBeNull();
  });
  it("vale o que a ficha escreveu, no lugar do padrão", () => {
    const upper = lightSets("Aproximação no 1º exercício: 50% × 8, depois 70% × 5")!.plan;
    const lower = lightSets(
      "Aproximação no 1º exercício: barra vazia × 10, 50% × 5, 70% × 3",
    )!.plan;
    expect(warmupText(80, "barbell", 20, upper)).toBe("40 kg × 8, 55 kg × 5");
    expect(warmupText(40, "barbell", 20, upper)).toBe("Barra vazia × 8, 27,5 kg × 5");
    expect(warmupText(null, "barbell", 20, upper)).toBe("Barra vazia × 8, depois ache a sua carga");
    expect(warmupText(80, "machine", 20, upper)).toBe("40 kg × 8, 55 kg × 5");
    expect(warmupText(80, "barbell", 20, lower)).toBe("Barra vazia × 10, 40 kg × 5, 55 kg × 3");
    expect(warmupText(40, "barbell", 20, lower)).toBe("Barra vazia × 10, 27,5 kg × 3");
    expect(warmupText(80, "machine", 20, lower)).toBe("40 kg × 5, 55 kg × 3");
  });
  it("em quilos, conforme o aparelho", () => {
    expect(warmupText(80, "barbell", 20)).toBe("Barra vazia × 10, 40 kg × 5, 55 kg × 3");
    expect(warmupText(80, "barbell", 0)).toBe("40 kg × 8, 55 kg × 5");
    expect(warmupText(20, "dumbbell", 20)).toBe("10 kg × 8, 14 kg × 5 em cada halter");
    expect(warmupText(null, "barbell", 20)).toBe("Barra vazia × 10, depois ache a sua carga");
    expect(warmupText(null, "machine", 20)).toBe("Bem leve × 8, depois ache a sua carga");
    expect(warmupText(20, "barbell", 20)).toBe("A carga é leve: comece direto na primeira série");
    expect(warmupText(null, "body", 20)).toBe("Só o movimento, devagar e sem cansar");
  });
});

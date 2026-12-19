import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ILLUSTRATION_IDS, illustrationFor, unknownKeys } from "./illustrations";

describe("ilustrações dos exercícios", () => {
  it("liga só exercícios que existem na biblioteca", () => {
    expect(unknownKeys()).toEqual([]);
  });
  it("todo número ligado tem arquivo, e não sobra arquivo sem uso", () => {
    for (const id of ILLUSTRATION_IDS)
      expect(existsSync(`public/exercicios/${id}.webp`)).toBe(true);
    const files = readdirSync("public/exercicios").filter((f) => f.endsWith(".webp"));
    expect(files.length).toBe(ILLUSTRATION_IDS.size);
  });
  it("acha pelo nome da ficha, sem acento e sem o que vem entre parênteses", () => {
    expect(illustrationFor("Supino reto com barra")).toBe("/exercicios/0042.webp");
    expect(illustrationFor("Remada unilateral com halter (comece pelo braço esquerdo)")).toBe(
      "/exercicios/0024.webp",
    );
    expect(illustrationFor("Puxada frente pegada aberta (ou barra fixa)")).toBe(
      "/exercicios/0097.webp",
    );
  });
  it("sem desenho do mesmo movimento, não mostra um parecido", () => {
    for (const n of ["Elevação pélvica", "Tríceps francês na corda", "Prancha", "Exercício meu"])
      expect(illustrationFor(n)).toBeNull();
  });
});

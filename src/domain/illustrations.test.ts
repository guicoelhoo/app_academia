import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ILLUSTRATION_IDS, mediaFor, unknownKeys, VIDEO_IDS } from "./illustrations";

const drawing = (n: string) => mediaFor(n)?.drawing;
const video = (n: string) => mediaFor(n)?.video?.src;

describe("ilustrações dos exercícios", () => {
  it("liga só exercícios que existem na biblioteca", () => {
    expect(unknownKeys()).toEqual([]);
  });
  it("todo número ligado tem arquivo, e não sobra arquivo sem uso", () => {
    for (const id of ILLUSTRATION_IDS)
      expect(existsSync(`public/exercicios/${id}.webp`)).toBe(true);
    const files = readdirSync("public/exercicios").filter((f) => f.endsWith(".webp"));
    expect(files.length).toBe(ILLUSTRATION_IDS.size);
    for (const id of VIDEO_IDS)
      for (const ext of ["mp4", "webp"])
        expect(existsSync(`public/exercicios/video/${id}.${ext}`)).toBe(true);
    expect(readdirSync("public/exercicios/video").length).toBe(VIDEO_IDS.size * 2);
  });
  it("acha pelo nome da ficha, sem acento e sem o que vem entre parênteses", () => {
    expect(drawing("Supino reto com barra")).toBe("/exercicios/0042.webp");
    expect(drawing("Remada unilateral com halter (comece pelo braço esquerdo)")).toBe(
      "/exercicios/0024.webp",
    );
    expect(drawing("Puxada frente pegada aberta (ou barra fixa)")).toBe("/exercicios/0097.webp");
  });
  it("liga o vídeo pelo nome da ficha", () => {
    expect(video("Hip thrust com barra")).toBe("/exercicios/video/246.mp4");
    expect(video("Afundo búlgaro (esquerda primeiro)")).toBe("/exercicios/video/155.mp4");
    expect(video("Cadeira extensora")).toBeUndefined();
  });
  it("sem imagem do mesmo movimento, não mostra uma parecida", () => {
    expect(mediaFor("Exercício meu")).toBeNull();
    expect(mediaFor("Prancha")).toMatchObject({ video: null, drawing: null });
  });
});

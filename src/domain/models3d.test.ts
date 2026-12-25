import { existsSync, readdirSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { type ClipHeader, type Header, readAsset, type RigHeader } from "@/player3d/asset";
import { LIBRARY } from "./builder/library";
import { mediaFor } from "./illustrations";
import { Skin } from "@/player3d/skin";
import { bodyFor, MODEL_IDS, modelFile, modelPoster, OWN_IDS, withFigure } from "./models3d";
import { onboardingSchema } from "./targets";

const BODIES = ["male", "female"] as const;
const read = <H extends Header>(url: string) => {
  const raw = gunzipSync(readFileSync(`public${url}`));
  return readAsset<H>(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer);
};

describe("modelos 3D", () => {
  it("todo exercício ligado tem movimento, corpo, aparelho e capa, nos dois corpos", () => {
    const rigs = new Set<string>();
    const equipment = new Set<string>();
    for (const id of MODEL_IDS)
      for (const body of BODIES) {
        const { header } = read<ClipHeader>(modelFile.clip(id, body));
        expect(header.share).toHaveLength(header.counts.length - 1);
        expect(header.layout).toHaveProperty(header.path);
        expect(header.layout).toHaveProperty(header.time);
        rigs.add(header.rig);
        for (const e of [header.prop, header.stationary]) if (e) equipment.add(e);
        expect(existsSync(`public${modelPoster(id, body)}`), `capa de ${id}`).toBe(true);
      }
    const bodies = new Set<string>(BODIES.map((b) => `${b}.webp`));
    for (const rig of rigs) {
      const { header } = read<RigHeader>(modelFile.rig(rig));
      expect(existsSync(`public${modelFile.rig(header.mesh)}`)).toBe(true);
      bodies.add(`${rig}.gz`).add(`${header.mesh}.gz`);
    }
    for (const e of equipment) read(modelFile.equipment(e));
    // Nem arquivo sem uso: eles pesam no repositório e na publicação.
    const dir = (d: string) => readdirSync(`public/exercicios/3d/${d}`);
    expect(dir("clips")).toHaveLength(MODEL_IDS.size * 2);
    expect(dir("capas")).toHaveLength(MODEL_IDS.size * 2);
    expect(new Set(dir("corpos"))).toEqual(bodies);
    expect(dir("aparelhos")).toHaveLength(equipment.size);
  }, 20_000); // descompacta centenas de arquivos: com a máquina ocupada, passa dos 5 s padrão
  it("os movimentos feitos aqui repetem sem emenda, com o corpo inteiro e acima do chão", () => {
    for (const id of OWN_IDS)
      for (const body of BODIES) {
        const clip = read<ClipHeader>(modelFile.clip(id, body));
        const bones = read<RigHeader>(modelFile.rig(clip.header.rig));
        const skin = new Skin(clip, { bones, mesh: read(modelFile.rig(bones.header.mesh)) });
        const { counts } = clip.header;
        expect(
          counts.reduce((a, b) => a + b),
          id,
        ).toBe(skin.indices.length);
        skin.pose(0);
        const first = skin.points.slice();
        const bounds = (axis: number) => {
          const at = skin.points.filter((_, i) => i % 3 === axis);
          return [at.reduce((a, b) => Math.min(a, b)), at.reduce((a, b) => Math.max(a, b))];
        };
        for (const f of [0, Math.floor(skin.frames / 4), Math.floor(skin.frames / 2)]) {
          skin.pose(f);
          expect(skin.points.every(Number.isFinite), id).toBe(true);
          expect(bounds(1)[0], `${id} no chão`).toBeGreaterThan(-0.005);
          expect(bounds(1)[1], `${id} na altura`).toBeLessThan(2);
        }
        skin.pose(skin.frames - 1);
        const gap = skin.points.reduce((most, p, i) => Math.max(most, Math.abs(p - first[i])), 0);
        expect(gap, `${id} volta ao começo`).toBeLessThan(0.02);
      }
  }, 30_000);
  it("todo exercício da biblioteca tem modelo 3D", () => {
    expect(LIBRARY.filter((e) => !mediaFor(e.name)?.model).map((e) => e.name)).toEqual([]);
  });
  it("todo modelo próprio está ligado a um exercício", () => {
    expect([...OWN_IDS].filter((id) => !MODEL_IDS.has(id))).toEqual([]);
    expect(mediaFor("Roda abdominal")?.model).toBe("ab-wheel-rollout");
    expect(mediaFor("Rosca direta com barra W")?.model).toBe("ez-bar-curl");
  });
  it("acha pelo nome da ficha, e o que tem modelo próprio não usa o parecido", () => {
    const model = (n: string) => mediaFor(n)?.model;
    expect(model("Supino reto com barra")).toBe("barbell-bench-press");
    expect(model("Leg press 45°")).toBe("machine-leg-press");
    expect(model("Leg press unilateral (esquerda primeiro)")).toBe(
      "machine-45-degree-single-leg-press",
    );
    expect(model("Búlgaro no Smith")).toBe("smith-machine-bulgarian-split-squat");
  });
  it("mostra o corpo do sexo respondido no primeiro acesso", () => {
    expect(bodyFor({ body: { sex: "f" } })).toBe("female");
    expect(bodyFor({ body: { sex: "m" } })).toBe("male");
    expect(bodyFor(null)).toBe("male");
  });
  it("a escolha nas Configurações vale mais que o sexo e não muda as respostas", () => {
    const saved = { body: { sex: "f", age: 30 }, targets: { kcal: 2000 } };
    expect(bodyFor(withFigure(saved, "male"))).toBe("male");
    expect(withFigure(saved, "male")).toEqual({ ...saved, figure: "male" });
    // Quem entrou com ficha de treinador: só a escolha não vira "primeiro acesso respondido".
    expect(bodyFor(withFigure(null, "female"))).toBe("female");
    expect(onboardingSchema.safeParse(withFigure(null, "female")).success).toBe(false);
  });
});

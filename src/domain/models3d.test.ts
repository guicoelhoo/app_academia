import { existsSync, readdirSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { type ClipHeader, type Header, readAsset, type RigHeader } from "@/player3d/asset";
import { mediaFor } from "./illustrations";
import { bodyFor, MODEL_IDS, modelFile, modelPoster } from "./models3d";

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
});

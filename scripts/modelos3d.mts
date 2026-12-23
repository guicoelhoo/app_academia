// Gera public/exercicios/3d a partir do acervo talktofit-3d-exercises (MIT):
//   git clone https://github.com/cihataykas/talktofit-3d-exercises
//   cd talktofit-3d-exercises && git checkout 80680b74a694138bb78b3e05ccd2ad7b6cb7c073
//   MODELOS3D=/caminho/talktofit-3d-exercises npx tsx scripts/modelos3d.mts
// Copia só os exercícios ligados em src/domain/models3d.ts. De cada um fica o movimento certo; os
// "erros comuns" do acervo saem, porque o app não os mostra e eles são a maior parte do arquivo.
// As capas são feitas depois, por scripts/capas3d.mts.
import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import sharp from "sharp";
import { MODEL_IDS } from "../src/domain/models3d";

const SRC = process.env.MODELOS3D;
if (!SRC)
  throw new Error("Diga onde está o acervo: MODELOS3D=/caminho npx tsx scripts/modelos3d.mts");
const DATA = `${SRC}/data`;
const OUT = "public/exercicios/3d";

type Layout = Record<string, [number, number]>;
type Json = Record<string, unknown> & { layout: Layout };

/** Monta um arquivo com os trechos pedidos, cada um alinhado em 4 bytes. */
function pack(header: Json, payload: Buffer, keys: string[]): Buffer {
  const layout: Layout = {};
  const chunks: Buffer[] = [];
  let at = 0;
  for (const key of keys) {
    const [offset, bytes] = header.layout[key];
    layout[key] = [at, bytes];
    const pad = (4 - (bytes % 4)) % 4;
    chunks.push(payload.subarray(offset, offset + bytes), Buffer.alloc(pad));
    at += bytes + pad;
  }
  const json = Buffer.from(JSON.stringify({ ...header, layout }));
  const start = Math.ceil((8 + json.length) / 16) * 16;
  const head = Buffer.alloc(start, " ");
  head.write("TTF1");
  head.writeUInt32LE(start, 4);
  json.copy(head, 8);
  return Buffer.concat([head, ...chunks]);
}

const sizes: Record<string, number> = {};
async function save(folder: string, name: string, data: Buffer) {
  await writeFile(`${OUT}/${folder}/${name}`, data);
  sizes[folder] = (sizes[folder] ?? 0) + data.length;
}

type Entry = { id: string; muscles: { share: number }[] };
const catalog = new Map(
  (JSON.parse(await readFile(`${DATA}/catalog.json`, "utf8")) as Entry[]).map((e) => [e.id, e]),
);

for (const folder of ["clips", "corpos", "aparelhos"]) {
  await rm(`${OUT}/${folder}`, { recursive: true, force: true });
  await mkdir(`${OUT}/${folder}`, { recursive: true });
}

const rigs = new Map<string, string>();
const equipment = new Set<string>();
for (const id of MODEL_IDS) {
  const entry = catalog.get(id);
  if (!entry) throw new Error(`"${id}" não está no acervo`);
  for (const body of ["male", "female"]) {
    const file = await readFile(`${DATA}/clips/${id}-${body}.bin`);
    const start = file.readUInt32LE(4);
    const h = JSON.parse(file.subarray(8, start).toString());
    const path: string = h.paths.good;
    // Um tempo próprio do movimento certo vale no lugar de "depth".
    const time: string = h.timings?.good ?? "depth";
    const keys = [path, `${path}Bar`, `${path}Parts`, time, "faces"].filter((k) => k in h.layout);
    const header = {
      layout: h.layout,
      counts: h.counts,
      colors: h.colors,
      rig: h.rig,
      fps: h.fps,
      share: entry.muscles.map((m) => m.share),
      path,
      time,
      prop: h.prop,
      propJoints: h.propJoints,
      stationary: h.stationary,
      parts: h.parts,
      shadows: h.shadows,
      camera: h.camera,
    };
    await save(
      "clips",
      `${id}-${body}.gz`,
      gzipSync(pack(header, file.subarray(start), keys), { level: 9 }),
    );
    rigs.set(h.rig, h.rigHash);
    for (const e of [h.prop, h.stationary]) if (e) equipment.add(e);
  }
}

const meshes = new Set<string>();
async function shared(from: string, folder: string, name: string, hash?: string) {
  const header = JSON.parse(await readFile(`${DATA}/${from}/${name}.json`, "utf8")) as Json;
  const bin = await readFile(`${DATA}/${from}/${name}.bin`);
  if (hash && createHash("sha256").update(bin).digest("hex") !== hash)
    throw new Error(`${name} não é o corpo que os movimentos esperam`);
  let small = { header, bin };
  if (hash) {
    // Costura, textura e triângulos se repetem entre os corpos: um arquivo só para cada malha.
    const { weld, uv, indices, ...rest } = header.layout;
    const same = createHash("sha256");
    for (const [at, size] of [weld, uv, indices]) same.update(bin.subarray(at, at + size));
    const mesh = `malha-${same.digest("hex").slice(0, 8)}`;
    if (!meshes.has(mesh)) {
      meshes.add(mesh);
      const data = pack({ layout: { weld, uv, indices } }, bin, ["weld", "uv", "indices"]);
      await save(folder, `${mesh}.gz`, gzipSync(data, { level: 9 }));
    }
    small = quantize({ ...header, layout: rest, mesh }, bin);
  }
  const keys = Object.keys(small.header.layout);
  await save(folder, `${name}.gz`, gzipSync(pack(small.header, small.bin, keys), { level: 9 }));
}

/**
 * "bind" é quase todo o peso de um corpo: 4 números de 32 bits por ligação. Em 16 bits, com cada
 * eixo junto, o arquivo cai para um terço. A pele muda menos de 0,3 mm; 1,5 mm no pior ponto.
 */
function quantize(header: Json, bin: Buffer) {
  const [at, size] = header.layout.bind;
  const n = size / 16;
  const value = (i: number, c: number) => bin.readFloatLE(at + 16 * i + 4 * c);
  const scale = [0, 1, 2, 3].map((c) => {
    let most = 0;
    for (let i = 0; i < n; i++) most = Math.max(most, Math.abs(value(i, c)));
    return most / 32767;
  });
  const out = Buffer.alloc(8 * n);
  for (let c = 0; c < 4; c++)
    for (let i = 0; i < n; i++)
      out.writeInt16LE(Math.round(value(i, c) / scale[c]), 2 * (n * c + i));
  const layout = { ...header.layout, bind: [bin.length, out.length] as [number, number] };
  return { header: { ...header, layout, bindScale: scale }, bin: Buffer.concat([bin, out]) };
}
for (const [name, hash] of rigs) await shared("rigs", "corpos", name, hash);
for (const name of equipment) await shared("equipment", "aparelhos", name);
for (const body of ["male", "female"])
  await save(
    "corpos",
    `${body}.webp`,
    await sharp(`${DATA}/skins/${body}.jpg`).resize(1024).webp({ quality: 82 }).toBuffer(),
  );

await writeFile(`${OUT}/LICENSE.txt`, await readFile(`${SRC}/LICENSE`));
const mb = (n: number) => `${(n / 1e6).toFixed(1)} MB`;
console.log(MODEL_IDS.size, "exercícios,", rigs.size, "corpos,", equipment.size, "aparelhos");
for (const [folder, bytes] of Object.entries(sizes)) console.log(folder, mb(bytes));

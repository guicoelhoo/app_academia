// Gera public/exercicios/*.webp a partir do acervo aberto do Everkinetic (CC BY-SA 4.0).
//   npx tsx scripts/ilustracoes.mts
// Cada arquivo tem os dois quadros lado a lado (início | fim), no mesmo enquadramento, com o traço
// preto em fundo transparente: o app inverte a cor no tema escuro.
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { ILLUSTRATION_IDS } from "../src/domain/illustrations";

const REPO =
  "https://raw.githubusercontent.com/everkinetic/data/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6";
const OUT = "public/exercicios";
const SIDE = 440; // lado de cada quadro, em px
const PAD = 12;

// Sem SVG no acervo: usa o PNG do site do autor (quadro 1, quadro 2).
const WEB: Record<string, string> = {
  "0003": "seated-shoulder-press-machine",
  "0006": "arnold-press",
  "0011": "barbell-shoulder-press",
  "0012": "dumbbell-shoulder-press",
  "0047": "butterfly-machine",
  "0097": "wide-grip-lat-pull-down",
};

async function get(path: string) {
  const r = await fetch(`${REPO}/${path}`);
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

/** Quadro em tons de cinza, sobre branco. */
async function frame(id: string, n: 0 | 1) {
  const web = WEB[id];
  const src = web
    ? sharp(await get(`src/images-web/${web}-${n + 1}.png`))
    : sharp(await get(`dist/svg/${id}-${n ? "tension" : "relaxation"}.svg`), { density: 220 });
  return src
    .flatten({ background: "#fff" })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
}

/** Caixa do desenho (pixels escuros) de um quadro. */
function box({ data, info }: Awaited<ReturnType<typeof frame>>) {
  let [l, t, r, b] = [info.width, info.height, 0, 0];
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++)
      if (data[(y * info.width + x) * info.channels] < 150) {
        l = Math.min(l, x);
        r = Math.max(r, x);
        t = Math.min(t, y);
        b = Math.max(b, y);
      }
  return { l, t, r, b };
}

async function build(id: string) {
  const frames = await Promise.all([frame(id, 0), frame(id, 1)]);
  const [a, b] = frames;
  if (a.info.width !== b.info.width || a.info.height !== b.info.height)
    console.warn(`${id}: quadros de tamanhos diferentes`);
  // O mesmo recorte nos dois: o corpo não pula de lugar quando a imagem alterna.
  const [p, q] = frames.map(box);
  const left = Math.min(p.l, q.l);
  const top = Math.min(p.t, q.t);
  const w = Math.min(a.info.width, b.info.width, Math.max(p.r, q.r) + 1) - left;
  const h = Math.min(a.info.height, b.info.height, Math.max(p.b, q.b) + 1) - top;
  const alphas = await Promise.all(
    frames.map(({ data, info }) =>
      sharp(data, { raw: info })
        .extract({ left, top, width: w, height: h })
        .resize(SIDE - 2 * PAD, SIDE - 2 * PAD, { fit: "contain", background: "#fff" })
        .extend({ top: PAD, bottom: PAD, left: PAD, right: PAD, background: "#fff" })
        .greyscale()
        .negate()
        .linear(1.15, -18) // some com o cinza do fundo dos PNGs
        .extractChannel(0)
        .raw()
        .toBuffer(),
    ),
  );
  const rgba = Buffer.alloc(SIDE * 2 * SIDE * 4);
  alphas.forEach((al, n) => {
    for (let y = 0; y < SIDE; y++)
      for (let x = 0; x < SIDE; x++) rgba[(y * SIDE * 2 + x + n * SIDE) * 4 + 3] = al[y * SIDE + x];
  });
  const out = await sharp(rgba, { raw: { width: SIDE * 2, height: SIDE, channels: 4 } })
    .webp({ quality: 50, alphaQuality: 60, effort: 6 })
    .toBuffer();
  await writeFile(`${OUT}/${id}.webp`, out);
  return out.length;
}

await mkdir(OUT, { recursive: true });
const ids = [...ILLUSTRATION_IDS];
let total = 0;
for (let i = 0; i < ids.length; i += 8)
  for (const n of await Promise.all(ids.slice(i, i + 8).map(build))) total += n;
console.log(`${ids.length} ilustrações, ${Math.round(total / 1024)} KB`);

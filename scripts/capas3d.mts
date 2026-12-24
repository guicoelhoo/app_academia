// Gera public/exercicios/3d/capas: uma imagem de cada modelo 3D, no ponto do movimento mais
// distante do começo. Rode depois de scripts/modelos3d.mts e
// de scripts/movimentos3d.mts:
//   npx tsx scripts/capas3d.mts            (só as que faltam)
//   npx tsx scripts/capas3d.mts --todas
import { existsSync } from "node:fs";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";
import { MODEL_IDS } from "../src/domain/models3d";

const OUT = "public/exercicios/3d/capas";
const SIZE = 320;
const all = process.argv.includes("--todas");
await mkdir(OUT, { recursive: true });
for (const f of await readdir(OUT))
  if (all || !MODEL_IDS.has(f.replace(/-(fe)?male\.webp$/, ""))) await rm(`${OUT}/${f}`);

const jobs = [...MODEL_IDS]
  .flatMap((id) => (["male", "female"] as const).map((body) => ({ id, body })))
  .filter((j) => !existsSync(`${OUT}/${j.id}-${j.body}.webp`));

const bundle = await build({
  stdin: {
    contents: `import { ExercisePlayer } from "@/player3d/player"; globalThis.ExercisePlayer = ExercisePlayer;`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  minify: true,
  write: false,
  format: "iife",
});
const script = bundle.outputFiles[0].text;

const fallback = `${process.env.LOCALAPPDATA}/ms-playwright/chromium-1248/chrome-win64/chrome.exe`;
const browser = await chromium.launch({
  executablePath: existsSync(chromium.executablePath()) ? undefined : fallback,
  args: ["--ignore-gpu-blocklist", ...(process.platform === "win32" ? ["--use-angle=d3d11"] : [])],
});

async function worker() {
  const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });
  await page.route("http://capas.test/**", (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/") return route.fulfill({ contentType: "text/html", body: "<body>" });
    return route.fulfill({ path: `public${pathname}` });
  });
  await page.goto("http://capas.test/");
  await page.addScriptTag({ content: script });
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const png = await page.evaluate(
      async ({ id, body, size }) => {
        const canvas = document.createElement("canvas");
        canvas.style.cssText = `width:${size}px;height:${size}px`;
        document.body.replaceChildren(canvas);
        // @ts-expect-error -- vem do pacote montado acima
        const player = new ExercisePlayer(canvas, "#ff5722");
        await player.load(id, body);
        const { skin } = player.loaded;
        const start = skin.points.slice();
        let best = 0;
        let most = -1;
        for (let i = 1; i < 12; i++) {
          skin.pose(Math.floor((i / 12) * skin.frames));
          let moved = 0;
          for (let k = 0; k < start.length; k += 9) moved += Math.abs(skin.points[k] - start[k]);
          for (let k = 1; k < start.length; k += 9) moved += Math.abs(skin.points[k] - start[k]);
          for (let k = 2; k < start.length; k += 9) moved += Math.abs(skin.points[k] - start[k]);
          if (moved > most) [most, best] = [moved, i / 12];
        }
        player.seek(best);
        const url = canvas.toDataURL("image/png"); // no mesmo instante do desenho
        player.dispose();
        return url;
      },
      { ...job, size: SIZE },
    );
    const image = Buffer.from(png.split(",")[1], "base64");
    await writeFile(
      `${OUT}/${job.id}-${job.body}.webp`,
      await sharp(image).webp({ quality: 80 }).toBuffer(),
    );
  }
}
await Promise.all([1, 2, 3, 4].map(worker));
await browser.close();
console.log((await readdir(OUT)).length, "capas");

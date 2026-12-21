// Gera public/exercicios/video/<id>.mp4 e .webp (capa) a partir dos vídeos abertos do wger.de,
// gravados por Goulart (CC BY-SA 4.0). Precisa do ffmpeg:
//   FFMPEG=/caminho/ffmpeg npx tsx scripts/videos.mts
// Cada clipe é um trecho sem corte que volta à mesma posição, sem som. O fim é fundido com o
// instante anterior ao começo, para a repetição não dar tranco.
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const FFMPEG = process.env.FFMPEG ?? "ffmpeg";
const OUT = "public/exercicios/video";
const FADE = 0.3;

/** Número do vídeo no wger → começo e fim do trecho, em segundos. */
const CLIPS: Record<string, [number, number]> = {
  61: [5.3, 11.6],
  64: [3.9, 10.5],
  83: [4.5, 8.1],
  85: [35.3, 42.7],
  87: [20.0, 22.5],
  90: [16.2, 21.4],
  94: [7.3, 9.8],
  96: [19.6, 22.1],
  99: [2.6, 8.8],
  104: [11.5, 17.7],
  105: [0.5, 5.2],
  108: [3.4, 6.1],
  111: [7.4, 10.6],
  116: [4.8, 8.1],
  120: [2.8, 5.8],
  121: [1.0, 5.4],
  125: [8.3, 10.8],
  126: [4.9, 9.5],
  127: [7.1, 9.7],
  129: [2.2, 8.0],
  130: [0.7, 3.2],
  135: [1.5, 4.1],
  136: [3.3, 5.9],
  139: [2.0, 7.4],
  140: [13.3, 16.5],
  145: [7.5, 11.2],
  149: [5.0, 8.7],
  155: [7.2, 13.5],
  158: [17.2, 22.0],
  161: [1.6, 6.0],
  169: [11.4, 17.3],
  172: [2.8, 8.9],
  181: [5.8, 10.4],
  182: [2.4, 7.0],
  183: [0.5, 3.6],
  184: [4.1, 7.3],
  186: [0.8, 6.0],
  190: [14.5, 17.0],
  192: [10.3, 12.9],
  193: [15.2, 19.4],
  197: [0.3, 2.8],
  200: [7.9, 10.6],
  204: [7.7, 11.9],
  208: [14.1, 16.6],
  211: [3.0, 5.5],
  213: [19.2, 21.7],
  214: [3.3, 10.5],
  217: [26.8, 32.0],
  221: [12.2, 15.3],
  222: [1.1, 8.3],
  226: [3.7, 7.7],
  227: [7.2, 9.7],
  230: [8.2, 11.1],
  246: [2.2, 6.8],
  247: [4.7, 8.0],
  248: [6.7, 10.4],
  251: [3.5, 8.3],
};

async function build(id: string, tmp: string) {
  const [from, to] = CLIPS[id];
  const info = (await (await fetch(`https://wger.de/api/v2/video/${id}/`)).json()) as {
    video: string;
    license: number;
    license_author: string;
  };
  // 2 = CC BY-SA 4.0. Se a licença ou o autor mudarem lá, o crédito do app ficaria errado.
  if (info.license !== 2 || info.license_author !== "Goulart")
    throw new Error(`${id}: licença ou autor diferente do esperado`);
  const src = join(tmp, `${id}.mp4`);
  await writeFile(src, Buffer.from(await (await fetch(info.video)).arrayBuffer()));
  const start = Math.max(0, from - FADE);
  const fade = from - start;
  const size = "scale=640:360:force_original_aspect_ratio=increase,crop=640:360,fps=30,setsar=1";
  const graph = [
    `[0:v]${size},format=yuv420p,split[a][b]`,
    `[a]trim=${from}:${to},setpts=PTS-STARTPTS[main]`,
    `[b]trim=${start}:${from},setpts=PTS-STARTPTS[pre]`,
    `[main][pre]xfade=duration=${fade}:offset=${to - from - fade}[v]`,
  ].join(";");
  await run(FFMPEG, [
    ...["-v", "error", "-y", "-i", src, "-filter_complex", graph, "-map", "[v]", "-an"],
    ...["-c:v", "libx264", "-profile:v", "main", "-crf", "29", "-preset", "slow"],
    ...["-pix_fmt", "yuv420p", "-movflags", "+faststart", "-map_metadata", "-1"],
    `${OUT}/${id}.mp4`,
  ]);
  await run(FFMPEG, [
    ...["-v", "error", "-y", "-i", `${OUT}/${id}.mp4`, "-frames:v", "1"],
    ...["-vf", "scale=480:270", "-c:v", "libwebp", "-quality", "70", `${OUT}/${id}.webp`],
  ]);
}

const tmp = await mkdtemp(join(tmpdir(), "videos-"));
await mkdir(OUT, { recursive: true });
try {
  const ids = Object.keys(CLIPS);
  for (let i = 0; i < ids.length; i += 4)
    await Promise.all(ids.slice(i, i + 4).map((id) => build(id, tmp)));
  console.log(`${ids.length} vídeos`);
} finally {
  await rm(tmp, { recursive: true, force: true });
}

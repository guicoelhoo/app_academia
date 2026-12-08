"use client";
// Lê a imagem do relatório do Unique Health no próprio aparelho (tesseract.js, sem enviar a
// imagem a lugar nenhum). Recorta cada bloco do layout fixo, amplia, tira a cor e passa pelo OCR;
// a interpretação dos números fica em src/domain/scanReport.ts.
// Os arquivos do OCR (~7 MB) vêm de /ocr (scripts/copy-ocr.mjs) e só são baixados aqui.
import {
  BLOCKS,
  CELLS,
  REPORT_SIZE,
  parseReport,
  type BlockName,
  type Box,
  type CellName,
  type ReadResult,
} from "@/domain/scanReport";

export class ReportImageError extends Error {}

/** Ampliações (e limiar de preto e branco) de cada leitura das células com número. */
const CELL_PASSES: [scale: number, threshold: number][] = [
  [6, 170],
  [4, 170],
  [8, 0],
  [5, 140],
];
const BLOCK_SCALE = 3;
const PAD = 16;

function crop(img: ImageBitmap, box: Box, scale: number, threshold: number) {
  const k = img.width / REPORT_SIZE.w;
  const [x0, y0, x1, y1] = box;
  const w = Math.round((x1 - x0) * scale);
  const h = Math.round((y1 - y0) * scale);
  const c = document.createElement("canvas");
  c.width = w + 2 * PAD;
  c.height = h + 2 * PAD;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k, PAD, PAD, w, h);

  // Cinza, contraste esticado (mais claro → branco, mais escuro → preto) e, se pedido, limiar.
  const px = g.getImageData(0, 0, c.width, c.height);
  const d = px.data;
  let lo = 255,
    hi = 0;
  for (let i = 0; i < d.length; i += 4) {
    const v = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    d[i] = v;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const span = Math.max(1, hi - lo);
  for (let i = 0; i < d.length; i += 4) {
    let v = ((d[i] - lo) / span) * 255;
    if (threshold) v = v >= threshold ? 255 : 0;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  g.putImageData(px, 0, 0);
  return c;
}

export async function readUniqueHealthReport(
  file: File,
  today: string,
  onProgress: (fraction: number) => void,
): Promise<ReadResult> {
  let img: ImageBitmap;
  try {
    img = await createImageBitmap(file);
  } catch {
    throw new ReportImageError("Não deu para abrir essa imagem. Use o PNG ou JPG exportado.");
  }
  const ratio = img.height / img.width;
  const expected = REPORT_SIZE.h / REPORT_SIZE.w;
  if (Math.abs(ratio - expected) > 0.08)
    throw new ReportImageError(
      "Essa imagem não parece o relatório completo do Unique Health (“Human body composition analysis report”).",
    );
  if (img.width < 900)
    throw new ReportImageError(
      "A imagem está pequena demais para ler os números. Exporte de novo pelo app, sem passar pelo WhatsApp.",
    );

  const { createWorker, OEM, PSM } = await import("tesseract.js");
  const worker = await createWorker("eng", OEM.LSTM_ONLY, {
    workerPath: "/ocr/worker.min.js",
    corePath: "/ocr",
    langPath: "/ocr",
    workerBlobURL: false,
    gzip: true,
  });
  const blockNames = Object.keys(BLOCKS) as BlockName[];
  const cellNames = Object.keys(CELLS) as CellName[];
  const total = blockNames.length + cellNames.length * CELL_PASSES.length;
  let done = 0;
  const step = () => onProgress(++done / total);

  try {
    const blocks: Partial<Record<BlockName, string>> = {};
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
      tessedit_char_whitelist: "",
    });
    for (const n of blockNames) {
      blocks[n] = (await worker.recognize(crop(img, BLOCKS[n], BLOCK_SCALE, 0))).data.text;
      step();
    }

    const cells: Partial<Record<CellName, string[]>> = {};
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_LINE,
      tessedit_char_whitelist: "0123456789.",
    });
    for (const n of cellNames) {
      cells[n] = [];
      for (const [scale, th] of CELL_PASSES) {
        cells[n].push((await worker.recognize(crop(img, CELLS[n], scale, th))).data.text.trim());
        step();
      }
    }
    const r = parseReport(blocks, cells, today);
    // Sem data e sem regiões, a imagem não é o relatório completo (ex.: o "Measurement report").
    if (!r.date && !r.scan.segments)
      throw new ReportImageError(
        "Não reconheci o relatório. Use o “Human body composition analysis report”, exportado pelo app.",
      );
    return r;
  } finally {
    img.close();
    await worker.terminate();
  }
}

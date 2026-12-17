"use client";
// Prepara a foto do treino: reduz para no máximo 1280 px e grava em JPEG novo. Redesenhar a imagem
// também descarta os dados escondidos do arquivo (local e aparelho em que foi tirada).
const MAX_SIDE = 1280;
const MAX_BYTES = 1_400_000; // o bucket aceita 1,5 MB

export async function toPostJpeg(file: File): Promise<{ blob: Blob; ratio: number }> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const ratio = c.width / c.height;
  if (ratio < 0.3 || ratio > 3.5) throw new Error("formato");
  for (const q of [0.82, 0.65, 0.45]) {
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", q));
    if (!blob) break;
    if (blob.size <= MAX_BYTES) return { blob, ratio };
  }
  throw new Error("imagem");
}

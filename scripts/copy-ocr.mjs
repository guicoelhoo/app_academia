// Copia os arquivos do OCR (tesseract.js) para public/ocr, servidos pelo próprio app: a CSP só
// permite o próprio domínio e a imagem da bioimpedância nunca sai do aparelho. Roda no
// postinstall (local e na Vercel). public/ocr não vai para o git.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const dir = (pkg) => dirname(require.resolve(`${pkg}/package.json`));
const out = join(process.cwd(), "public", "ocr");
mkdirSync(out, { recursive: true });

const files = [
  [join(dir("tesseract.js"), "dist", "worker.min.js"), "worker.min.js"],
  // Só o motor LSTM (OEM 1), nas três variantes que o tesseract.js escolhe conforme o aparelho.
  ...["", "simd-", "relaxedsimd-"].map((v) => [
    join(dir("tesseract.js-core"), `tesseract-core-${v}lstm.wasm.js`),
    `tesseract-core-${v}lstm.wasm.js`,
  ]),
  [
    join(dir("@tesseract.js-data/eng"), "4.0.0_best_int", "eng.traineddata.gz"),
    "eng.traineddata.gz",
  ],
];
for (const [from, name] of files) copyFileSync(from, join(out, name));
console.log(`OCR: ${files.length} arquivos em public/ocr`);

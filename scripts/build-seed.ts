// Gera o PROGRAM completo de um atleta, validado.
// Uso: npm run program:build -- <perfil.json> <saida.json> [fichas.json] [--fiel]
//   ex.: npm run program:build -- private/athletes/guilherme.json private/programs/guilherme.json
//   Sem fichas.json usa o bloco Upper/Lower público. --fiel: plano escrito por treinador; as regras
//   de prescrição (tempo, deload, alta demanda seguida) viram aviso em vez de erro.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { buildProgram, checkProgram, weeklySets } from "../src/domain/program/build";
import { programBaseSchema } from "../src/domain/program/schema";
import { UPPER_LOWER_4S } from "./program/upper-lower-4s";

const args = process.argv.slice(2);
const faithful = args.includes("--fiel");
const [profilePath, outPath, basePath] = args.filter((a) => a !== "--fiel");
if (!profilePath || !outPath) {
  console.error("Uso: npm run program:build -- <perfil.json> <saida.json> [fichas.json] [--fiel]");
  process.exit(1);
}

const profile = JSON.parse(readFileSync(profilePath, "utf8"));
const base = basePath
  ? programBaseSchema.parse(JSON.parse(readFileSync(basePath, "utf8")))
  : UPPER_LOWER_4S;
const program = buildProgram(base, profile, { faithful });
if (faithful)
  for (const w of checkProgram(base, profile.athlete.sessionMin).soft) console.warn("aviso:", w);

for (const [code, t] of Object.entries(program.templates))
  console.log(code, t.minutes.join("/"), "min");
const weeks = [0, 1, 2, 3].map((wk) => weeklySets(base, wk));
console.log(
  "séries por semana",
  weeks.join(" → "),
  `deload ${Math.round((weeks[3] / weeks[2]) * 100)}%`,
);

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(program, null, 1) + "\n", "utf8");
console.log("ok", outPath);

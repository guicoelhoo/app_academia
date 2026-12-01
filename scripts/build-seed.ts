// Gera o PROGRAM completo de um atleta, validado.
// Uso: npm run program:build -- <perfil.json> <saida.json>
//   ex.: npm run program:build -- private/athletes/guilherme.json private/programs/guilherme.json
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { buildProgram, weeklySets } from "../src/domain/program/build";
import { UPPER_LOWER_4S } from "./program/upper-lower-4s";

const [profilePath, outPath] = process.argv.slice(2);
if (!profilePath || !outPath) {
  console.error("Uso: npm run program:build -- <perfil.json> <saida.json>");
  process.exit(1);
}

const profile = JSON.parse(readFileSync(profilePath, "utf8"));
const program = buildProgram(UPPER_LOWER_4S, profile);

for (const [code, t] of Object.entries(program.templates))
  console.log(code, t.minutes.join("/"), "min");
const weeks = [0, 1, 2, 3].map((wk) => weeklySets(UPPER_LOWER_4S, wk));
console.log(
  "séries por semana",
  weeks.join(" → "),
  `deload ${Math.round((weeks[3] / weeks[2]) * 100)}%`,
);

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(program, null, 1) + "\n", "utf8");
console.log("ok", outPath);

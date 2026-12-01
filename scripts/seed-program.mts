// Cadastra (ou troca) o programa ativo de um usuário, validado pelo mesmo schema do app.
// Uso: npm run program:seed -- <email|usuario> <programa.json> [--local]
//   ex.: npm run program:seed -- guicoelhoo private/programs/guilherme.json
import { readFileSync } from "node:fs";
import { programSchema } from "../src/domain/program/schema";
import { findUser, target } from "./lib/target";

const { args, admin } = target(process.argv.slice(2));
const [login, file] = args;
if (!login || !file) {
  console.error("Uso: npm run program:seed -- <email|usuario> <programa.json> [--local]");
  process.exit(1);
}

const parsed = programSchema.safeParse(JSON.parse(readFileSync(file, "utf8")));
if (!parsed.success) {
  console.error(
    "Programa inválido:\n" +
      parsed.error.issues.map((i) => `- ${i.path.join(".")}: ${i.message}`).join("\n"),
  );
  process.exit(1);
}
const program = parsed.data;

const user = await findUser(admin, login);
if (!user) {
  console.error("Usuário não encontrado:", login);
  process.exit(1);
}

// Um programa ativo por vez: o anterior fica guardado, inativo.
const off = await admin
  .from("programs")
  .update({ is_active: false })
  .eq("user_id", user.id)
  .eq("is_active", true);
if (off.error) throw off.error;

const { data, error } = await admin
  .from("programs")
  .insert({ user_id: user.id, data: program, schema_version: program.version, is_active: true })
  .select("id")
  .single();
if (error) throw error;

const st = await admin.from("program_state").insert({
  program_id: data.id,
  user_id: user.id,
  start_date: program.startDate,
  updated_at: new Date().toISOString(),
});
if (st.error) throw st.error;

console.log(
  `Programa "${program.name}" ativo para ${login} (${data.id}), início em ${program.startDate}.`,
);

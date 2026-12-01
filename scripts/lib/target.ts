// Escolhe o Supabase dos scripts: --local usa o do Docker; sem a flag, o de produção (.env.local).
// A chave secreta só existe aqui, na máquina; nunca vai para o navegador.
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function readEnvFile(path: string) {
  if (!existsSync(path)) return {};
  return Object.fromEntries(
    readFileSync(path, "utf8")
      .split(/\r?\n/)
      .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/))
      .filter((m): m is RegExpMatchArray => !!m)
      .map((m) => [m[1], m[2]]),
  );
}

export function target(argv: string[]) {
  const local = argv.includes("--local");
  const args = argv.filter((a) => a !== "--local");
  let url: string, secret: string;
  if (local) {
    const out = execSync("npx supabase status -o env", {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const env = Object.fromEntries(
      out
        .split(/\r?\n/)
        .map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/))
        .filter((m): m is RegExpMatchArray => !!m)
        .map((m) => [m[1], m[2]]),
    );
    url = env.API_URL;
    secret = env.SECRET_KEY;
  } else {
    const env = readEnvFile(".env.local");
    url = env.NEXT_PUBLIC_SUPABASE_URL;
    secret = env.SUPABASE_SECRET_KEY;
  }
  if (!url || !secret)
    throw new Error(local ? "Supabase local parado (npx supabase start)." : "Preencha .env.local.");
  console.log(`Alvo: ${local ? "Supabase LOCAL" : "Supabase de PRODUÇÃO"} (${new URL(url).host})`);
  return { args, url, admin: createClient(url, secret, { auth: { persistSession: false } }) };
}

/** Acha o usuário por e-mail ou @usuário. */
export async function findUser(admin: SupabaseClient, login: string) {
  const v = login.trim().toLowerCase().replace(/^@/, "");
  if (v.includes("@")) {
    for (let page = 1; page < 20; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 100 });
      if (error) throw error;
      const u = data.users.find((x) => x.email?.toLowerCase() === v);
      if (u) return { id: u.id, email: u.email! };
      if (data.users.length < 100) break;
    }
    return null;
  }
  const { data } = await admin.from("profiles").select("id").eq("username", v).maybeSingle();
  if (!data) return null;
  const { data: u } = await admin.auth.admin.getUserById((data as { id: string }).id);
  return u.user ? { id: u.user.id, email: u.user.email! } : null;
}

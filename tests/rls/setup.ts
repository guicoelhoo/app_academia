// Lê URL e chaves do Supabase LOCAL (Docker). Os testes de RLS nunca tocam o banco de produção.
import { execSync } from "node:child_process";

export function localSupabase() {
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
  const url = env.API_URL;
  if (!url || !/^http:\/\/(127\.0\.0\.1|localhost)/.test(url))
    throw new Error("Supabase local não está rodando (npx supabase start).");
  return { url, publishable: env.PUBLISHABLE_KEY, secret: env.SECRET_KEY };
}

// Limite de tentativas de senha. O login roda no servidor, então o Supabase vê o endereço da
// Vercel e não o de quem tenta: o limite por pessoa fica aqui (tabela login_failures).
//   mesma conta e mesmo aparelho/rede: 5 erros em 15 min
//   mesma conta, de qualquer lugar:     30 erros em 15 min
//   mesmo endereço, qualquer conta:     20 erros em 15 min
// Conta e endereço vão para o banco embaralhados (hash), nunca em texto.
import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { supabaseAdmin } from "@/lib/supabase/admin";

const hash = (v: string) => createHash("sha256").update(`brasa:${v}`).digest("hex").slice(0, 32);

/** Endereço de quem fez o pedido. Na Vercel, o primeiro do x-forwarded-for é o do aparelho. */
async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "?").trim();
}

export async function loginKeys(login: string) {
  return {
    account: hash(login.trim().toLowerCase().replace(/^@/, "")),
    ip: hash(await clientIp()),
  };
}

type Keys = Awaited<ReturnType<typeof loginKeys>>;

/** Pode tentar? Se o banco falhar, deixa: o limite do próprio Supabase continua valendo. */
export async function loginAllowed(k: Keys): Promise<boolean> {
  const { data, error } = await supabaseAdmin().rpc("login_allowed", {
    p_account: k.account,
    p_ip: k.ip,
  });
  return error ? true : data !== false;
}

export async function loginResult(k: Keys, ok: boolean) {
  await supabaseAdmin().rpc("login_result", { p_account: k.account, p_ip: k.ip, p_ok: ok });
}

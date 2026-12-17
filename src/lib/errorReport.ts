// Aviso de erro para quem cuida do app (tabela app_errors, função report_error). Vai só a mensagem,
// a tela e o navegador: nada de quem foi nem do que a pessoa digitou. Nunca pode, ele mesmo, quebrar.
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./supabase/env";

export type ErrorReport = {
  p_source: string;
  p_message: string;
  p_stack: string | null;
  p_path: string | null;
  p_agent: string | null;
  p_version: string | null;
};

/** Tira e-mails, ids, endereços completos e textos entre aspas (podem ser algo digitado). */
export const scrub = (s: string) =>
  s
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "<email>")
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "<id>")
    .replace(/(https?:\/\/[^\s?#)]+)[?#][^\s)]*/g, "$1")
    .replace(/"[^"\n]{25,}"/g, '"…"');

/** Coisas do navegador ou da rede, que não são defeito do app. */
const NOISE =
  /failed to fetch|load failed|networkerror|network request failed|aborterror|aborted|resizeobserver|^script error|not allowed by the user agent|-extension:\/\//i;

/** Monta o aviso; null quando não vale avisar. */
export function buildReport(
  source: string,
  error: unknown,
  where: { path?: string | null; agent?: string | null } = {},
): ErrorReport | null {
  const e = error as {
    name?: unknown;
    message?: unknown;
    stack?: unknown;
    digest?: unknown;
  } | null;
  const isObj = typeof error === "object" && error !== null;
  const digest = isObj && e?.digest ? String(e.digest) : "";
  // redirect() e notFound() do Next passam por aqui como "erros".
  if (digest.startsWith("NEXT_")) return null;
  const text = isObj && e?.message ? `${e.name ?? "Erro"}: ${e.message}` : String(error);
  const stack = isObj && typeof e?.stack === "string" ? e.stack : "";
  if (NOISE.test(text) || /-extension:\/\//.test(stack)) return null;
  return {
    p_source: source,
    p_message: scrub(text + (digest ? ` (${digest})` : "")).slice(0, 300),
    p_stack: stack ? scrub(stack).slice(0, 2000) : null,
    p_path: where.path?.split(/[?#]/)[0].slice(0, 120) ?? null,
    p_agent: where.agent?.slice(0, 200) ?? null,
    p_version: process.env.NEXT_PUBLIC_VERSION ?? null,
  };
}

/** Envia. Devolve false só quando não houve resposta (sem rede): aí vale tentar depois. */
export async function sendReport(report: ErrorReport, signal?: AbortSignal): Promise<boolean> {
  if (!SUPABASE_URL) return true;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/rpc/report_error`, {
      method: "POST",
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify(report),
      keepalive: true,
      signal,
    });
    return true;
  } catch {
    return false;
  }
}

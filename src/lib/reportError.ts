// Lado do navegador do aviso de erros. Sem internet, guarda até 5 no aparelho e manda depois.
import { buildReport, sendReport, type ErrorReport } from "./errorReport";

const KEY = "brasa:errors";
const MAX = 5;
const seen = new Set<string>();

const read = (): ErrorReport[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
function write(list: ErrorReport[]) {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX)));
    else localStorage.removeItem(KEY);
  } catch {
    // sem espaço ou bloqueado: perde o aviso, nunca o app
  }
}

/** Avisa um erro. O mesmo erro vai uma vez por abertura, e no máximo 5 diferentes. */
export function reportError(source: string, error: unknown) {
  if (process.env.NODE_ENV !== "production" || typeof window === "undefined") return;
  try {
    const r = buildReport(source, error, { path: location.pathname, agent: navigator.userAgent });
    if (!r || seen.has(r.p_message) || seen.size >= MAX) return;
    seen.add(r.p_message);
    void sendReport(r).then((ok) => {
      if (!ok) write([...read(), r]);
    });
  } catch {
    // avisar um erro nunca pode causar outro
  }
}

/** Manda o que ficou guardado de quando não havia internet. */
export async function flushErrors() {
  const list = read();
  if (!list.length) return;
  write([]);
  const left: ErrorReport[] = [];
  for (const r of list) if (!(await sendReport(r))) left.push(r);
  if (left.length) write([...left, ...read()]);
}

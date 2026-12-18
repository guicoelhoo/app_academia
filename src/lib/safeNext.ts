// Para onde ir depois de entrar ou de um link de e-mail: só caminhos deste site. Sem isso,
// "/\site-falso.com" passaria por um caminho interno e o navegador abriria outro site.
const BASE = "https://brasa.invalid";

export function safeNext(v: unknown): string {
  const s = typeof v === "string" ? v : "";
  if (!s.startsWith("/") || /[\\\u0000-\u001f]/.test(s)) return "/";
  try {
    const u = new URL(s, BASE);
    return u.origin === BASE ? u.pathname + u.search + u.hash : "/";
  } catch {
    return "/";
  }
}

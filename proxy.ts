// Renova a sessão do Supabase a cada requisição. Quem não está logado vai para a página de entrada
// (/conheca) quando abre o endereço principal, e para /login nas outras páginas do app.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = [
  "/login",
  "/conheca",
  "/esqueci-senha",
  "/cadastro",
  "/termos",
  "/privacidade",
  "/auth/",
  "/convite/",
  // vitrine de componentes: só existe fora de produção (a página dá 404 lá)
  ...(process.env.NODE_ENV === "production" ? [] : ["/dev/"]),
];

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });

  // getClaims valida o token; não troque por getSession (não valida).
  const { data } = await supabase.auth.getClaims();
  const loggedIn = Boolean(data?.claims?.sub);
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(p));

  if (!loggedIn && !isPublic) {
    const to = request.nextUrl.clone();
    to.pathname = path === "/" ? "/conheca" : "/login";
    to.search = path === "/" ? "" : `?de=${encodeURIComponent(path)}`;
    return NextResponse.redirect(to);
  }
  if (loggedIn && (path === "/login" || path === "/cadastro" || path === "/conheca")) {
    const to = request.nextUrl.clone();
    to.pathname = "/";
    to.search = "";
    return NextResponse.redirect(to);
  }
  return response;
}

export const config = {
  matcher: [
    // Fora: arquivos estáticos, ícones, manifest, imagem OG e os crons.
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|opengraph-image|manifest.webmanifest|sw.js|brand/|ocr/|exercicios/|api/keepalive|api/lembretes|.*\\.(?:png|svg|jpg|jpeg|webp|mp4|ico|woff2?)$).*)",
  ],
};

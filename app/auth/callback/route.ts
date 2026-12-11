// Volta do Google e dos links de e-mail antigos (os novos usam /auth/confirm): troca o código por
// uma sessão e segue para `next`. O código só serve no navegador que fez o pedido.
import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? "/";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";

  if (code) {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }
  const type = next === "/redefinir-senha" ? "&type=recovery" : "";
  return NextResponse.redirect(`${origin}/auth/confirm?erro=${code ? "navegador" : "link"}${type}`);
}

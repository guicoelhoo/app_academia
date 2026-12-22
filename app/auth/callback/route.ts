// Volta do Google e dos links de e-mail antigos (os novos usam /auth/confirm): troca o código por
// uma sessão e segue para `next`. O código só serve no navegador que fez o pedido.
import { NextResponse, type NextRequest } from "next/server";
import { claimInvite } from "@/lib/claimInvite";
import { safeNext } from "@/lib/safeNext";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  if (code) {
    const supabase = await supabaseServer();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (next === "/") await claimInvite(supabase, data.user);
      return NextResponse.redirect(`${origin}${next}`);
    }
  }
  // Desistiu no Google ou a troca falhou: volta ao login, sem perder o convite.
  if (searchParams.get("via") === "google")
    return NextResponse.redirect(`${origin}/login?erro=google&de=${encodeURIComponent(next)}`);
  const type = next === "/redefinir-senha" ? "&type=recovery" : "";
  return NextResponse.redirect(`${origin}/auth/confirm?erro=${code ? "navegador" : "link"}${type}`);
}

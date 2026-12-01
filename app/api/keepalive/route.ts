// Mantém o Supabase Free acordado: o projeto pausa depois de ~7 dias sem uso. O cron diário da
// Vercel (vercel.json) chama esta rota com "Authorization: Bearer <CRON_SECRET>".
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`)
    return new Response("Não autorizado", { status: 401 });

  // Uma leitura mínima conta como atividade no banco.
  const { error } = await supabaseAdmin()
    .from("profiles")
    .select("id", { count: "exact", head: true });
  if (error) return Response.json({ ok: false }, { status: 502 });
  return Response.json({ ok: true });
}

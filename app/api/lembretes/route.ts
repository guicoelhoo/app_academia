// Chamada a cada 10 minutos pelo GitHub (.github/workflows/lembretes.yml) com
// "Authorization: Bearer <CRON_SECRET>". Envia o lembrete de treino a quem está na hora.
import { runReminders } from "@/lib/reminders";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { pushConfigured, sendWebPush } from "@/lib/webPush";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`)
    return new Response("Não autorizado", { status: 401 });
  // Sem as chaves, ainda não foi configurado: responde certo para o agendador não reclamar.
  if (!pushConfigured()) return Response.json({ ok: true, configured: false });
  try {
    return Response.json({ ok: true, ...(await runReminders(supabaseAdmin(), sendWebPush)) });
  } catch {
    return Response.json({ ok: false }, { status: 502 });
  }
}

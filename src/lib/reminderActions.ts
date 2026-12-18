"use server";
// Aviso de teste do lembrete: manda para os aparelhos da própria pessoa, para ela ver se chegou.
import { sendWebPush, pushConfigured } from "@/lib/webPush";
import { REMINDER } from "@/lib/reminders";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

export async function sendTestReminder(): Promise<{ sent: number; error?: string }> {
  const { data } = await (await supabaseServer()).auth.getUser();
  const uid = data.user?.id;
  if (!uid) return { sent: 0, error: "Entre de novo para testar." };
  if (!pushConfigured()) return { sent: 0, error: "Os lembretes ainda não foram configurados." };
  const admin = supabaseAdmin();
  const { data: devices } = await admin
    .from("push_devices")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", uid);
  let sent = 0;
  for (const d of devices ?? []) {
    try {
      const r = await sendWebPush(
        { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
        JSON.stringify({
          ...REMINDER,
          title: "Teste do lembrete",
          body: "Chegou! O aviso funciona.",
        }),
      );
      if (r?.gone) await admin.from("push_devices").delete().eq("id", d.id);
      else sent++;
    } catch {
      // um aparelho com problema não impede o teste nos outros
    }
  }
  return sent
    ? { sent }
    : { sent, error: "Não consegui enviar. Desligue e ligue o lembrete de novo." };
}

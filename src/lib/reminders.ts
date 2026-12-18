// Envia os lembretes de treino que estão na hora. Sem importar nada só de servidor: quem chama
// entrega o banco (service role) e a função que envia, assim o teste usa um envio de mentira.
import type { SupabaseClient } from "@supabase/supabase-js";
import { isDue, type Device } from "../domain/reminders";

export type PushTarget = { endpoint: string; keys: { p256dh: string; auth: string } };
export type Sender = (to: PushTarget, payload: string) => Promise<{ gone: boolean } | void>;

type Row = Device & { id: string; user_id: string; endpoint: string; p256dh: string; auth: string };

export const REMINDER = {
  title: "Hora de treinar",
  body: "Seu treino de hoje está esperando.",
  url: "/",
};

/** Percorre os aparelhos ligados e envia a quem está na janela e ainda não treinou hoje. */
export async function runReminders(db: SupabaseClient, send: Sender, now = new Date()) {
  const { data, error } = await db.from("push_devices").select("*").eq("enabled", true);
  if (error) throw error;
  const out = { checked: 0, sent: 0, skipped: 0, removed: 0, failed: 0 };
  for (const d of (data ?? []) as Row[]) {
    out.checked++;
    const due = isDue(d, now);
    if (!due?.due) continue;
    // Já treinou hoje: não avisa (e não pergunta de novo nas próximas 10 minutos).
    const { count } = await db
      .from("workout_sessions")
      .select("*", { count: "exact", head: true })
      .eq("user_id", d.user_id)
      .eq("done_on", due.date)
      .is("deleted_at", null);
    if (count) {
      await db.from("push_devices").update({ last_sent: due.date }).eq("id", d.id);
      out.skipped++;
      continue;
    }
    try {
      const r = await send(
        { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
        JSON.stringify(REMINDER),
      );
      if (r?.gone) {
        await db.from("push_devices").delete().eq("id", d.id);
        out.removed++;
      } else {
        await db.from("push_devices").update({ last_sent: due.date }).eq("id", d.id);
        out.sent++;
      }
    } catch {
      out.failed++; // tenta de novo na próxima rodada, dentro da janela
    }
  }
  return out;
}

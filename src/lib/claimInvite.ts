// Amizade de quem criou a conta por um convite. O código veio nos dados do cadastro porque o e-mail
// de confirmação pode abrir em outro navegador.
import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { inviteCode } from "./invite";

const FRESH_MS = 10 * 60 * 1000;

/**
 * Chamar logo depois de confirmar o e-mail. Só vale nos primeiros minutos: o código continua nos
 * dados da conta, e uma entrada futura não pode refazer uma amizade que a pessoa desfez.
 * Se o convite não valer mais ou falhar, a pessoa entra do mesmo jeito.
 */
export async function claimInvite(supabase: SupabaseClient, user: User | null) {
  const code = inviteCode(user?.user_metadata?.convite);
  const confirmed = Date.parse(user?.email_confirmed_at ?? "");
  if (!code || !(Date.now() - confirmed < FRESH_MS)) return;
  await supabase.rpc("accept_invite", { p_code: code });
}

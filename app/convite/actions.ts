"use server";
import { inviteCode } from "@/lib/invite";
import { supabaseServer } from "@/lib/supabase/server";

export type AcceptState = { result: "accepted" | "already" | "self" | "invalid" | "error" } | null;

/** Aceita o convite. Só com o toque da pessoa: abrir o link nunca cria amizade. */
export async function acceptInvite(_: AcceptState, form: FormData): Promise<AcceptState> {
  const code = inviteCode(form.get("codigo"));
  if (!code) return { result: "invalid" };
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc("accept_invite", { p_code: code });
  return { result: error ? "error" : data };
}

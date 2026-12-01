"use server";
// Login, saída e recuperação de senha. Tudo roda no servidor: o e-mail ligado a um nome de
// usuário nunca vai para o navegador, e os erros são genéricos para não revelar quem existe.
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

export type FormState = { error?: string; ok?: string; login?: string } | undefined;

const GENERIC = "Usuário ou senha incorretos.";

/** Aceita e-mail ou @usuário; devolve o e-mail ou null. */
async function resolveEmail(login: string): Promise<string | null> {
  const v = login.trim().toLowerCase().replace(/^@/, "");
  if (!v) return null;
  if (v.includes("@")) return v;
  if (!/^[a-z0-9._]{3,30}$/.test(v)) return null;
  const admin = supabaseAdmin();
  const { data: profile } = await admin
    .from("profiles")
    .select("id")
    .eq("username", v)
    .maybeSingle();
  if (!profile) return null;
  const { data } = await admin.auth.admin.getUserById(profile.id);
  return data.user?.email ?? null;
}

/** Só caminhos internos, para o "?de=" não virar redirecionamento para outro site. */
function safeNext(v: FormDataEntryValue | null) {
  const s = String(v ?? "");
  return s.startsWith("/") && !s.startsWith("//") ? s : "/";
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const login = String(form.get("login") ?? "");
  const password = String(form.get("password") ?? "");
  if (!login.trim() || !password) return { error: "Preencha usuário e senha.", login };

  const email = await resolveEmail(login);
  if (!email) return { error: GENERIC, login };

  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: GENERIC, login };
  redirect(safeNext(form.get("de")));
}

export async function signOut() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/login");
}

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function requestPasswordReset(_: FormState, form: FormData): Promise<FormState> {
  const done = {
    ok: "Se esse usuário existir, mandamos um link para o e-mail dele. Confira também o spam.",
  };
  const email = await resolveEmail(String(form.get("login") ?? ""));
  if (!email) return done; // mesma resposta: não revela se a conta existe
  const supabase = await supabaseServer();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await origin()}/auth/callback?next=/redefinir-senha`,
  });
  return done;
}

export async function updatePassword(_: FormState, form: FormData): Promise<FormState> {
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  if (password.length < 8) return { error: "A senha precisa de pelo menos 8 caracteres." };
  if (password !== confirm) return { error: "As duas senhas não são iguais." };
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "Não deu para trocar a senha. Peça um link novo e tente de novo." };
  redirect("/");
}

"use server";
// Login, saída e recuperação de senha. Tudo roda no servidor: o e-mail ligado a um nome de
// usuário nunca vai para o navegador, e os erros são genéricos para não revelar quem existe.
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { loginAllowed, loginKeys, loginResult } from "@/lib/loginGuard";
import { buildReport, sendReport } from "@/lib/errorReport";
import { claimInvite } from "@/lib/claimInvite";
import { inviteCode } from "@/lib/invite";
import { safeNext } from "@/lib/safeNext";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

export type FormState =
  | {
      error?: string;
      ok?: string;
      login?: string;
      fields?: Record<string, string>;
      /** Senha certa, mas o e-mail do cadastro ainda não foi confirmado. */
      unconfirmed?: boolean;
    }
  | undefined;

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

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const login = String(form.get("login") ?? "");
  const password = String(form.get("password") ?? "");
  if (!login.trim() || !password) return { error: "Preencha usuário e senha.", login };

  // O limite vem antes de qualquer consulta: a resposta é a mesma exista a conta ou não.
  const keys = await loginKeys(login);
  if (!(await loginAllowed(keys)))
    return { error: "Muitas tentativas. Espere 15 minutos e tente de novo.", login };

  const email = await resolveEmail(login);
  const supabase = await supabaseServer();
  const { data, error } = email
    ? await supabase.auth.signInWithPassword({ email, password })
    : { data: null, error: { code: "sem_conta" } };
  // O Supabase só diz isso com a senha certa: não revela nada a quem não é o dono, e não conta
  // como tentativa errada.
  const unconfirmed = error?.code === "email_not_confirmed";
  await loginResult(keys, !error || unconfirmed);
  if (unconfirmed) return { unconfirmed, login };
  if (error) return { error: GENERIC, login };
  // O link do e-mail pode confirmar a conta sem abrir a sessão (outro navegador, link trocado): o
  // convite do cadastro é usado aqui, na primeira entrada.
  await claimInvite(supabase, data?.user ?? null);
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
    // O envio tem limite por hora e o Supabase recusa em silêncio aqui: o aviso vale para todos,
    // sem revelar se a conta existe.
    ok: "Se esse usuário existir, mandamos um link para o e-mail dele. Confira também o spam e use sempre o e-mail mais recente. Não chegou em alguns minutos? Espere 1 hora e peça de novo.",
  };
  const email = await resolveEmail(String(form.get("login") ?? ""));
  if (!email) return done; // mesma resposta: não revela se a conta existe
  const supabase = await supabaseServer();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await origin()}/auth/callback?next=/redefinir-senha`,
  });
  return done;
}

/** Manda de novo o e-mail de confirmação do cadastro. A resposta é a mesma, exista a conta ou não. */
export async function resendConfirmation(_: FormState, form: FormData): Promise<FormState> {
  const login = String(form.get("login") ?? "");
  const email = await resolveEmail(login);
  if (email) {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: `${await origin()}/auth/callback?next=/` },
    });
    if (error && error.status !== 429) await reportEmail("reenvio", error.code);
  }
  return {
    login,
    ok: "Se esse cadastro ainda espera confirmação, mandamos outro e-mail. Vale só o mais recente; confira também o spam. Não chegou em alguns minutos? O envio tem limite por hora: espere 1 hora e peça de novo.",
  };
}

/** Falha no envio vira aviso de erro (sem dizer de quem): sem isso, o cadastro pararia calado. */
async function reportEmail(where: string, code: string | undefined) {
  const report = buildReport("servidor", new Error(`${where}: ${code ?? "sem código"}`), {
    path: "/cadastro",
  });
  if (report) await sendReport(report);
}

/** Gasta o link do e-mail (só aqui, com o toque da pessoa) e abre a sessão. */
export async function confirmLink(_: FormState, form: FormData): Promise<FormState> {
  const token_hash = String(form.get("token_hash") ?? "");
  const recovery = form.get("type") === "recovery";
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.verifyOtp({
    token_hash,
    type: recovery ? "recovery" : "email",
  });
  if (error) return { error: "link" };
  if (!recovery) await claimInvite(supabase, data.user);
  redirect(recovery ? "/redefinir-senha" : "/");
}

export async function updatePassword(_: FormState, form: FormData): Promise<FormState> {
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  if (password.length < 8) return { error: "A senha precisa de pelo menos 8 caracteres." };
  if (password !== confirm) return { error: "As duas senhas não são iguais." };
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.updateUser({ password });
  if (error?.code === "same_password")
    return { error: "Essa já é a sua senha atual. Escolha outra ou entre com ela." };
  if (error) return { error: "Não deu para trocar a senha. Peça um link novo e tente de novo." };
  redirect("/");
}

/** Versão dos termos e da política aceitos no cadastro (guardada no perfil com a data). */
const TERMS_VERSION = "2026-12";

/** Cria a conta. A confirmação chega por e-mail; o perfil nasce pelo gatilho do banco. */
export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const fields = {
    name: String(form.get("name") ?? "")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 60),
    username: String(form.get("username") ?? "")
      .trim()
      .toLowerCase()
      .replace(/^@/, ""),
    email: String(form.get("email") ?? "")
      .trim()
      .toLowerCase(),
  };
  const password = String(form.get("password") ?? "");
  const back = (error: string) => ({ error, fields });

  if (!fields.name) return back("Digite seu nome.");
  if (!/^[a-z0-9._]{3,30}$/.test(fields.username))
    return back("O usuário precisa de 3 a 30 letras minúsculas, números, ponto ou _.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) return back("Confira o e-mail.");
  if (password.length < 8) return back("A senha precisa de pelo menos 8 caracteres.");
  if (form.get("terms") !== "on")
    return back("Para criar a conta, aceite os termos de uso e a política de privacidade.");

  const { data: taken } = await supabaseAdmin()
    .from("profiles")
    .select("id")
    .eq("username", fields.username)
    .maybeSingle();
  if (taken)
    return back(
      "Esse usuário já existe. Escolha outro. Se a conta é sua, toque em Entrar: dá para pedir outro e-mail de confirmação por lá.",
    );

  const convite = inviteCode(form.get("convite"));
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signUp({
    email: fields.email,
    password,
    options: {
      data: {
        name: fields.name,
        username: fields.username,
        terms: TERMS_VERSION,
        ...(convite ? { convite } : {}),
      },
      emailRedirectTo: `${await origin()}/auth/callback?next=/`,
    },
  });
  if (error) {
    if (error.code === "over_email_send_rate_limit")
      return back("O limite de e-mails por hora acabou. Espere 1 hora e tente de novo.");
    if (error.status === 429)
      return back("Muitos cadastros agora. Espere alguns minutos e tente de novo.");
    if (/password/i.test(error.message)) return back("Escolha uma senha mais forte.");
    await reportEmail("cadastro", error.code);
    if (error.code === "email_address_not_authorized")
      return back(
        "Não conseguimos mandar o e-mail de confirmação para esse endereço. Avise quem te chamou para o Brasa.",
      );
    return back("Não deu para criar a conta agora. Tente de novo em instantes.");
  }
  // Sem confirmação de e-mail (banco local, por exemplo) a sessão já vem pronta.
  if (data.session) {
    await claimInvite(supabase, data.user);
    redirect("/");
  }
  // Mesma resposta se o e-mail já tinha conta: não revela quem está cadastrado.
  return {
    fields,
    ok: `Pronto! Mandamos um link de confirmação para ${fields.email}. Abra o e-mail neste aparelho para entrar. Confira também o spam.`,
  };
}

/** Exclui a conta e tudo o que é dela (registros, programa, fotos). Não dá para desfazer. */
export async function deleteAccount(_: FormState, form: FormData): Promise<FormState> {
  if (
    String(form.get("confirm") ?? "")
      .trim()
      .toUpperCase() !== "EXCLUIR"
  )
    return { error: "Digite EXCLUIR para confirmar." };
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: "Sua sessão expirou. Entre de novo e tente outra vez." };
  const uid = data.user.id;
  const admin = supabaseAdmin();

  // Fotos primeiro (o Storage não apaga em cascata); depois o usuário, que leva o resto junto.
  for (const bucket of ["avatars", "posts"]) {
    // A listagem vem em páginas; para quando não sobra nada ou a remoção falha.
    for (;;) {
      const { data: files } = await admin.storage.from(bucket).list(uid, { limit: 100 });
      if (!files?.length) break;
      const { data: gone, error } = await admin.storage
        .from(bucket)
        .remove(files.map((f) => `${uid}/${f.name}`));
      if (error || !gone?.length)
        return { error: "Não deu para excluir agora. Tente de novo em instantes." };
    }
  }
  const { error } = await admin.auth.admin.deleteUser(uid);
  if (error) return { error: "Não deu para excluir agora. Tente de novo em instantes." };

  await supabase.auth.signOut({ scope: "local" });
  redirect("/login?conta=excluida");
}

/** O @usuário está livre? (A RLS não deixa o navegador ver o perfil dos outros.) */
export async function usernameAvailable(username: string): Promise<boolean> {
  const u = username.trim().toLowerCase();
  if (!/^[a-z0-9._]{3,30}$/.test(u)) return false;
  const supabase = await supabaseServer();
  const { data: me } = await supabase.auth.getUser();
  if (!me.user) return false;
  const { data } = await supabaseAdmin()
    .from("profiles")
    .select("id")
    .eq("username", u)
    .maybeSingle();
  return !data || data.id === me.user.id;
}

"use client";
// Carrega quem está logado, o perfil e o programa ativo (validado pelo mesmo schema do seed).
// Abre primeiro com a cópia guardada no aparelho, então funciona sem internet; com rede,
// confirma a sessão e atualiza. Só desloga quando o servidor recusa a sessão, nunca por falta
// de conexão.
import { isAuthApiError, isAuthSessionMissingError } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { programSchema, type Program } from "@/domain/program/schema";
import { supabaseBrowser } from "@/lib/supabase/client";
import {
  askPersistentStorage,
  DRAFT,
  dropDevice,
  lastUser,
  readDevice,
  rememberUser,
  writeDevice,
} from "@/offline/device";

export type Profile = {
  id: string;
  name: string;
  username: string;
  avatar_path: string | null;
  /** Quando terminou o primeiro acesso; null manda para /bem-vindo. */
  onboarded_at?: string | null;
  /** Respostas e metas do primeiro acesso (formato em src/domain/targets.ts). */
  onboarding?: unknown;
  /** false: o @usuário foi gerado e a pessoa ainda pode escolher o dela (uma vez). */
  username_chosen?: boolean;
  terms_accepted_at?: string | null;
};

export const PROFILE_COLS =
  "id, name, username, avatar_path, onboarded_at, onboarding, username_chosen, terms_accepted_at";

export type Account =
  | { status: "loading" }
  | { status: "error"; message: string }
  | {
      status: "ready";
      profile: Profile;
      program: { id: string; data: Program } | null;
      /** true quando veio do servidor; false quando é a cópia do aparelho (pode estar antiga). */
      fresh?: boolean;
    };

type Saved = { profile: Profile; program: { id: string; data: unknown } | null };

/** Programa guardado só vale se ainda passar no schema atual (um deploy pode ter mudado). */
function fromSaved(s: Saved | undefined): Account | null {
  if (!s?.profile) return null;
  if (!s.program) return { status: "ready", profile: s.profile, program: null };
  const parsed = programSchema.safeParse(s.program.data);
  return parsed.success
    ? { status: "ready", profile: s.profile, program: { id: s.program.id, data: parsed.data } }
    : null;
}

/**
 * Sessão recusada de verdade pelo servidor (token revogado, usuário removido). Qualquer outra
 * falha (sem rede, erro 5xx, projeto pausado) mantém o app aberto com a cópia do aparelho.
 */
const rejected = (e: unknown) =>
  isAuthSessionMissingError(e) ||
  (isAuthApiError(e) && (e.status ?? 0) >= 400 && (e.status ?? 0) <= 403);

/** Apaga as cópias e os rascunhos de um usuário; a fila de envio fica. */
const dropCopies = (uid: string) =>
  Promise.all(["account", "logs", DRAFT.answers, DRAFT.plan].map((k) => dropDevice(uid, k)));

/** Conta carregada e uma função para atualizar o perfil na memória depois de salvar. */
export function useAccount(): [Account, (patch: Partial<Profile>) => void] {
  const [state, setState] = useState<Account>({ status: "loading" });
  const router = useRouter();

  useEffect(() => {
    let alive = true;
    (async () => {
      const supabase = supabaseBrowser();
      // Apaga as cópias deste usuário, mas não a fila: ela sobe quando ele entrar de novo.
      const toLogin = async (who: string | null) => {
        if (who) await dropCopies(who);
        await supabase.auth.signOut({ scope: "local" }).catch(() => {});
        router.replace("/login");
      };

      // 1) Quem é: a sessão vem do cookie. Se ela precisar ser renovada e não houver rede,
      //    usa o último usuário deste aparelho; se o servidor recusar, volta ao login.
      let uid: string | null = null;
      try {
        const { data, error } = await supabase.auth.getSession();
        if (data.session) uid = data.session.user.id;
        else if (!error || rejected(error)) return toLogin(lastUser());
        else uid = lastUser();
      } catch {
        uid = lastUser();
      }
      if (!uid) return toLogin(null);

      // 2) Abre com a cópia do aparelho, se houver.
      const saved = fromSaved(await readDevice<Saved>(uid, "account"));
      if (saved && alive) setState(saved);
      askPersistentStorage();

      // 3) Com rede: confirma a sessão e atualiza perfil e programa.
      const { data: auth, error: authErr } = await supabase.auth
        .getUser()
        .catch((e: unknown) => ({ data: { user: null }, error: e }));
      if (!alive) return;
      if (!auth.user && (rejected(authErr) || authErr == null)) return toLogin(uid);
      if (!auth.user) {
        // Sem rede: segue com a cópia; sem cópia, não há o que mostrar.
        if (!saved)
          setState({
            status: "error",
            message: "Sem conexão. Abra o app com internet uma vez para ele funcionar offline.",
          });
        return;
      }
      if (auth.user.id !== uid) {
        // Outra conta neste aparelho: some a cópia da anterior (a fila dela fica guardada).
        await dropCopies(uid);
      }
      rememberUser(auth.user.id);

      const [{ data: profile, error: pErr }, { data: prog, error: gErr }] = await Promise.all([
        supabase.from("profiles").select(PROFILE_COLS).eq("id", auth.user.id).single(),
        supabase.from("programs").select("id, data").eq("is_active", true).maybeSingle(),
      ]);
      if (!alive) return;
      if (pErr || gErr || !profile) {
        if (!saved)
          setState({
            status: "error",
            message: "Não deu para carregar sua conta. Confira a conexão.",
          });
        return;
      }
      let program: { id: string; data: Program } | null = null;
      if (prog) {
        const parsed = programSchema.safeParse(prog.data);
        if (!parsed.success) {
          setState({ status: "error", message: "O programa salvo está num formato inválido." });
          return;
        }
        program = { id: prog.id, data: parsed.data };
      }
      setState({ status: "ready", profile: profile as Profile, program, fresh: true });
      void writeDevice(auth.user.id, "account", { profile, program } satisfies Saved);
    })();
    return () => {
      alive = false;
    };
  }, [router]);

  const patchProfile = useCallback(
    (patch: Partial<Profile>) =>
      setState((s) => {
        if (s.status !== "ready") return s;
        const next = { ...s, profile: { ...s.profile, ...patch } };
        void writeDevice(s.profile.id, "account", {
          profile: next.profile,
          program: next.program,
        } satisfies Saved);
        return next;
      }),
    [],
  );
  return [state, patchProfile];
}

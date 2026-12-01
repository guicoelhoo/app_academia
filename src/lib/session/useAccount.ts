"use client";
// Carrega quem está logado, o perfil e o programa ativo (validado pelo mesmo schema do seed).
// Na fase de offline isto passa a ler primeiro do IndexedDB.
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { programSchema, type Program } from "@/domain/program/schema";
import { supabaseBrowser } from "@/lib/supabase/client";

export type Profile = { id: string; name: string; username: string; avatar_path: string | null };

export type Account =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; profile: Profile; program: { id: string; data: Program } | null };

/** Conta carregada e uma função para atualizar o perfil na memória depois de salvar. */
export function useAccount(): [Account, (patch: Partial<Profile>) => void] {
  const [state, setState] = useState<Account>({ status: "loading" });
  const router = useRouter();

  useEffect(() => {
    let alive = true;
    (async () => {
      const supabase = supabaseBrowser();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) {
        // Sessão inválida (ex.: usuário removido): limpa os cookies antes de ir para o login,
        // senão o proxy ainda vê um token assinado e devolve para cá.
        await supabase.auth.signOut({ scope: "local" });
        router.replace("/login");
        return;
      }
      const [{ data: profile, error: pErr }, { data: prog, error: gErr }] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, name, username, avatar_path")
          .eq("id", auth.user.id)
          .single(),
        supabase.from("programs").select("id, data").eq("is_active", true).maybeSingle(),
      ]);
      if (!alive) return;
      if (pErr || gErr || !profile) {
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
      setState({ status: "ready", profile: profile as Profile, program });
    })();
    return () => {
      alive = false;
    };
  }, [router]);

  const patchProfile = useCallback(
    (patch: Partial<Profile>) =>
      setState((s) => (s.status === "ready" ? { ...s, profile: { ...s.profile, ...patch } } : s)),
    [],
  );
  return [state, patchProfile];
}

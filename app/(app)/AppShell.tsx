"use client";
// Casco da área logada. As páginas sempre renderizam (o Next precisa disso para pré-montar a
// navegação); enquanto a conta carrega, elas mostram um esqueleto. Erro e "sem programa"
// substituem a página só depois de carregar.
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, type ReactNode } from "react";
import { EmptyState } from "@/components/EmptyState";
import { FloatingBottomNav } from "@/components/FloatingBottomNav";
import { SyncStatus } from "@/components/SyncStatus";
import { Toaster } from "@/components/Toast";
import { AccountContext, type ReadyAccount } from "@/lib/session/AccountContext";
import { useAccount } from "@/lib/session/useAccount";
import { signOutSafely } from "@/offline/signOut";
import { registerServiceWorker } from "@/offline/register";
import { useLogs } from "@/store/logs";

export { useReadyAccount } from "@/lib/session/AccountContext";

export function SignOutButton() {
  return (
    <form action={signOutSafely}>
      <button className="h-12 rounded-2xl border border-line-2 bg-card-2 px-5 font-bold">
        Sair
      </button>
    </form>
  );
}

/** Telas em tela cheia, sem a barra de navegação (ex.: execução do treino). */
const FULLSCREEN = /^\/treino\//;

export function AppShell({ children }: { children: ReactNode }) {
  const [account, patchProfile] = useAccount();
  const load = useLogs((s) => s.load);
  const path = usePathname();
  const router = useRouter();

  const profile = account.status === "ready" ? account.profile : null;
  const program = account.status === "ready" ? account.program : null;
  const ready: ReadyAccount | null = useMemo(
    () => (profile && program ? { profile, program, patchProfile } : null),
    [profile, program, patchProfile],
  );

  const userId = ready?.profile.id;
  const programId = ready?.program.id;
  const programStart = ready?.program.data.startDate;
  useEffect(() => {
    if (userId && programId && programStart) load(userId, programId, programStart);
  }, [userId, programId, programStart, load]);
  useEffect(() => {
    if (userId) void registerServiceWorker();
  }, [userId]);

  // Quem ainda não fez o primeiro acesso vai para as perguntas.
  // null = o servidor diz que não fez; ausente (cópia antiga do aparelho) conta como feito.
  const needsOnboarding = account.status === "ready" && account.profile.onboarded_at === null;
  useEffect(() => {
    if (needsOnboarding) router.replace("/bem-vindo");
  }, [needsOnboarding, router]);

  let body: ReactNode = children;
  if (needsOnboarding) {
    body = <div className="min-h-[60dvh]" aria-busy="true" aria-label="Carregando" />;
  } else if (account.status === "error") {
    body = (
      <EmptyState title="Algo deu errado" body={account.message}>
        <button
          onClick={() => window.location.reload()}
          className="h-12 rounded-2xl bg-acc px-5 font-bold text-white"
        >
          Tentar de novo
        </button>
      </EmptyState>
    );
  } else if (account.status === "ready" && !account.program) {
    const first = account.profile.name.split(" ")[0];
    body = (
      <EmptyState
        title={`${first}, seu programa está sendo preparado`}
        body="Assim que ele for cadastrado, seus treinos, metas e refeições aparecem aqui."
      >
        <SignOutButton />
      </EmptyState>
    );
  }

  const showNav = !!ready && !FULLSCREEN.test(path);
  return (
    <AccountContext value={ready}>
      <div className="mx-auto w-full max-w-[520px] px-5 pt-[calc(var(--safe-t)+4px)] pb-[calc(150px+var(--safe-b))]">
        {body}
      </div>
      {showNav ? <FloatingBottomNav /> : null}
      {ready ? <SyncStatus withNav={showNav} /> : null}
      <Toaster />
    </AccountContext>
  );
}

"use client";
// Casco da área logada. As páginas sempre renderizam (o Next precisa disso para pré-montar a
// navegação); enquanto a conta carrega, elas mostram um esqueleto. Erro e "sem programa"
// substituem a página só depois de carregar.
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { DeleteAccount } from "@/components/DeleteAccount";
import { EmptyState } from "@/components/EmptyState";
import { BottomNav } from "@/components/BottomNav";
import { SyncStatus } from "@/components/SyncStatus";
import { Toaster } from "@/components/Toast";
import { AccountContext, type ReadyAccount } from "@/lib/session/AccountContext";
import { useAccount } from "@/lib/session/useAccount";
import { signOutSafely } from "@/offline/signOut";
import { cacheIllustrations, registerServiceWorker } from "@/offline/register";
import { programImages } from "@/domain/illustrations";
import { bodyFor } from "@/domain/models3d";
import { useLogs } from "@/store/logs";

export { useReadyAccount } from "@/lib/session/AccountContext";

export function SignOutButton() {
  return (
    <form action={signOutSafely}>
      <button className="h-12 rounded-xl border border-transparent bg-card-2 px-5 font-bold">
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
  // Sem cópia dos registros no aparelho e sem rede: avisa em vez de ficar carregando.
  const unavailable = useLogs((s) => s.unavailable && !s.ready);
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
  const programData = ready?.program.data;
  const figure = bodyFor(ready?.profile.onboarding);
  useEffect(() => {
    if (programData) void cacheIllustrations(programImages(programData, figure));
  }, [programData, figure]);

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
          className="h-12 rounded-xl bg-acc px-5 font-bold text-on-acc"
        >
          Tentar de novo
        </button>
      </EmptyState>
    );
  } else if (ready && unavailable) {
    body = (
      <EmptyState
        title="Sem conexão"
        body="Seus treinos ainda não estão guardados neste aparelho. Abra o app com internet uma vez e ele passa a funcionar offline."
      >
        <button
          onClick={() => window.location.reload()}
          className="h-12 rounded-xl bg-acc px-5 font-bold text-on-acc"
        >
          Tentar de novo
        </button>
      </EmptyState>
    );
  } else if (account.status === "ready" && !account.program) {
    const first = account.profile.name.split(" ")[0];
    body = <NoProgram first={first} />;
  }

  const showNav = !!ready && !FULLSCREEN.test(path);
  return (
    <AccountContext value={ready}>
      <div className="mx-auto w-full max-w-[520px] px-5 pt-[calc(var(--safe-t)+4px)] pb-[calc(104px+var(--safe-b))]">
        {body}
      </div>
      {/* Faixa fixa no topo: o texto que rola não aparece sob a barra de status. */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-20 h-[calc(var(--safe-t)+16px)] bg-[linear-gradient(var(--bg)_calc(100%-16px),rgb(var(--bg-rgb)/0))]"
      />
      {showNav ? <BottomNav /> : null}
      {ready ? <SyncStatus withNav={showNav} /> : null}
      <Toaster />
    </AccountContext>
  );
}

/** Conta sem programa: monta o treino no app. Sair e excluir a conta continuam à mão (LGPD). */
function NoProgram({ first }: { first: string }) {
  const [deleting, setDeleting] = useState(false);
  return (
    <EmptyState
      title={`${first}, vamos montar seu treino`}
      body="Escolha um modelo pronto, ajuste os exercícios se quiser e comece hoje mesmo."
    >
      <Link
        href="/montar"
        className="press inline-flex h-12 items-center rounded-xl bg-acc px-5 font-bold text-on-acc"
      >
        Montar meu treino
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <SignOutButton />
        <button
          onClick={() => setDeleting(true)}
          className="h-12 px-2 text-sm font-semibold text-danger"
        >
          Excluir minha conta
        </button>
      </div>
      <BottomSheet open={deleting} onClose={() => setDeleting(false)} title="Excluir minha conta?">
        {deleting ? <DeleteAccount onCancel={() => setDeleting(false)} /> : null}
      </BottomSheet>
    </EmptyState>
  );
}

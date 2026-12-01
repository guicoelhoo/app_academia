"use client";
// Casco da área logada. As páginas sempre renderizam (o Next precisa disso para pré-montar a
// navegação); enquanto a conta carrega, elas mostram um esqueleto. Erro e "sem programa"
// substituem a página só depois de carregar.
import { createContext, use, type ReactNode } from "react";
import { signOut } from "../(auth)/actions";
import { EmptyState } from "@/components/EmptyState";
import type { Program } from "@/domain/program/schema";
import { useAccount, type Profile } from "@/lib/session/useAccount";

type Ready = { profile: Profile; program: { id: string; data: Program } };
const AccountContext = createContext<Ready | null>(null);

/** Perfil e programa do usuário logado, ou null enquanto carrega. */
export function useReadyAccount(): Ready | null {
  return use(AccountContext);
}

export function SignOutButton() {
  return (
    <form action={signOut}>
      <button className="h-12 rounded-2xl border border-line-2 bg-card-2 px-5 font-bold">
        Sair
      </button>
    </form>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const account = useAccount();

  let body: ReactNode = children;
  let ready: Ready | null = null;
  if (account.status === "error") {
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
  } else if (account.status === "ready" && account.program) {
    ready = { profile: account.profile, program: account.program };
  }

  return (
    <AccountContext value={ready}>
      <div className="mx-auto w-full max-w-[520px] px-[18px] pt-[calc(var(--safe-t)+16px)] pb-[calc(var(--safe-b)+40px)]">
        {body}
      </div>
    </AccountContext>
  );
}

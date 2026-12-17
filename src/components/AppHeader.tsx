"use client";
// Cabeçalho fixo: título à esquerda, ação e atalho do Perfil à direita. Telas fora da barra de
// abas têm voltar no lugar do atalho.
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { ProfileLink } from "./ProfileLink";
import { Icon } from "./ui/Icon";

export function AppHeader({
  title,
  action,
  back,
}: {
  title: string;
  action?: ReactNode;
  /** Para onde "Voltar" leva quando não há tela anterior. */
  back?: string;
}) {
  const router = useRouter();
  return (
    <header className="sticky top-0 z-20 -mx-5 flex min-h-[60px] items-center gap-1 bg-bg px-5 pt-[calc(var(--safe-t)+10px)] pb-2 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-6 after:bg-[linear-gradient(var(--bg),rgb(var(--bg-rgb)/0))]">
      {back ? (
        <button
          className="press -ml-2.5 grid size-11 flex-none place-items-center"
          onClick={() => (window.history.length > 1 ? router.back() : router.push(back))}
          aria-label="Voltar"
        >
          <Icon name="back" />
        </button>
      ) : null}
      <h1 className={back ? "min-w-0 flex-1 text-[22px]" : "min-w-0 flex-1 truncate text-[30px]"}>
        {title}
      </h1>
      {action ? (
        <div className={back ? "-mr-2.5 flex flex-none" : "mr-1 flex flex-none"}>{action}</div>
      ) : null}
      {back ? null : <ProfileLink />}
    </header>
  );
}

// Cabeçalho fixo das abas: ofensiva à esquerda, título no centro, ação à direita.
import type { ReactNode } from "react";
import { FlameIcon } from "./ui/Icon";

export function AppHeader({
  title,
  streak,
  action,
}: {
  title: string;
  streak: number;
  action?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-20 -mx-5 grid min-h-[60px] grid-cols-[72px_1fr_72px] items-center bg-bg px-5 pt-[calc(var(--safe-t)+6px)] pb-2 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-6 after:bg-[linear-gradient(var(--bg),rgb(var(--bg-rgb)/0))]">
      <span
        className="inline-flex items-center gap-1.5 text-xl font-extrabold"
        aria-label={`Ofensiva de ${streak} ${streak === 1 ? "treino" : "treinos"}`}
      >
        <FlameIcon />
        {streak}
      </span>
      <h1 className="text-center text-[22px]">{title}</h1>
      <div className="flex gap-1 justify-self-end">{action}</div>
    </header>
  );
}

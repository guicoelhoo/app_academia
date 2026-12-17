"use client";
// Barra de navegação fixa no pé, com as 5 abas e o nome de cada uma. O Perfil abre pela foto no Início.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./ui/Icon";
import { cx } from "./ui/primitives";

export const TABS: { href: string; icon: IconName; label: string }[] = [
  { href: "/", icon: "home", label: "Início" },
  { href: "/treinos", icon: "dumb", label: "Treinos" },
  { href: "/amigos", icon: "people", label: "Amigos" },
  { href: "/progresso", icon: "chart", label: "Progresso" },
  { href: "/nutricao", icon: "food", label: "Nutrição" },
];

export function BottomNav({ active }: { active?: string }) {
  const path = usePathname();
  const current = active ?? path;
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg pb-[var(--safe-b)]"
    >
      <div className="mx-auto grid h-16 max-w-[520px] grid-cols-5 px-1">
        {TABS.map((t) => {
          const on = t.href === "/" ? current === "/" : current.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={on ? "page" : undefined}
              className={cx(
                "press grid content-center justify-items-center gap-1 text-xs",
                on ? "font-bold text-ink" : "text-mute",
              )}
            >
              <Icon name={t.icon} size={24} />
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

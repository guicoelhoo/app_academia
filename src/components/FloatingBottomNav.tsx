"use client";
// Barra de navegação em pílula flutuante, com as 5 abas.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./ui/Icon";
import { cx } from "./ui/primitives";

export const TABS: { href: string; icon: IconName; label: string }[] = [
  { href: "/", icon: "home", label: "Início" },
  { href: "/treinos", icon: "dumb", label: "Treinos" },
  { href: "/progresso", icon: "chart", label: "Progresso" },
  { href: "/nutricao", icon: "food", label: "Nutrição" },
  { href: "/perfil", icon: "user", label: "Perfil" },
];

export function FloatingBottomNav({ active }: { active?: string }) {
  const path = usePathname();
  const current = active ?? path;
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed bottom-[calc(14px+var(--safe-b))] left-1/2 z-30 grid h-[72px] w-[min(488px,calc(100%-28px))] -translate-x-1/2 grid-cols-5 items-center rounded-full border border-line-2 bg-[rgb(44_44_48/0.78)] px-1.5 shadow-[0_10px_40px_rgb(0_0_0/0.55)] backdrop-blur-[18px] backdrop-saturate-[1.4]"
    >
      {TABS.map((t) => {
        const on = t.href === "/" ? current === "/" : current.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-label={t.label}
            aria-current={on ? "page" : undefined}
            className={cx(
              "press relative grid h-[58px] place-items-center rounded-full",
              on
                ? "bg-[#141416] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.05)]"
                : "text-ink-2",
            )}
          >
            <Icon name={t.icon} size={26} />
            {on ? <span className="absolute bottom-[7px] size-1 rounded-full bg-acc" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}

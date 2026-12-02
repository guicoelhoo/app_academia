// Card de ficha ou refeição na grade de 2 colunas: miniaturas redondas, "+N" e menu "…".
import type { ReactNode } from "react";
import { Icon, type IconName } from "./ui/Icon";
import { cx } from "./ui/primitives";

/** Fundos das miniaturas de comida (uma cor por opção) com o ícone em tom claro. */
export const FOOD_BG = [
  "bg-food-1 text-food-ink",
  "bg-food-2 text-food-ink",
  "bg-food-3 text-food-ink",
];

export function Thumbs({
  icons,
  max = 2,
  tone = "light",
}: {
  icons: IconName[];
  max?: number;
  tone?: "light" | "food";
}) {
  const shown = icons.slice(0, max);
  return (
    <div className="flex items-center">
      {shown.map((ic, n) => (
        <span
          key={n}
          className={cx(
            "grid size-10 flex-none place-items-center rounded-full border-2 border-card",
            n > 0 && "-ml-2.5",
            tone === "food" ? `${FOOD_BG[n % 3]}` : "bg-ink text-card",
          )}
        >
          <Icon name={ic} size={20} strokeWidth={2.2} />
        </span>
      ))}
      {icons.length > max ? (
        <span className="-ml-2.5 grid size-10 place-items-center rounded-full border-2 border-card bg-ink text-sm font-extrabold text-card">
          +{icons.length - max}
        </span>
      ) : null}
    </div>
  );
}

export function WorkoutCard({
  title,
  subtitle,
  icons,
  figure,
  thumbTone,
  badge,
  highlighted,
  onOpen,
  onMenu,
  menuLabel,
}: {
  title: string;
  subtitle: string;
  icons?: IconName[];
  /** No lugar das miniaturas (ex.: a figura com os músculos da ficha). */
  figure?: ReactNode;
  thumbTone?: "light" | "food";
  badge?: ReactNode;
  highlighted?: boolean;
  onOpen: () => void;
  onMenu?: () => void;
  menuLabel?: string;
}) {
  return (
    <div
      className={cx(
        "relative grid content-start gap-2.5 rounded-card border bg-card p-4 text-left",
        highlighted ? "border-acc/35" : "border-line",
      )}
    >
      {/* O card inteiro abre; o botão "…" fica por cima com o próprio alvo de 44 px. */}
      <button
        onClick={onOpen}
        className="press absolute inset-0 rounded-card"
        aria-label={`Abrir ${title}`}
      />
      <div className="pointer-events-none relative grid gap-2.5">
        <div className="pr-8">
          {figure ?? (
            <Thumbs icons={icons ?? []} max={thumbTone === "food" ? 3 : 2} tone={thumbTone} />
          )}
        </div>
        <h3 className="text-[19px] leading-tight">{title}</h3>
        <p className="text-sm font-semibold text-mute">{subtitle}</p>
        {badge ? <div className="justify-self-start">{badge}</div> : null}
      </div>
      {onMenu ? (
        <button
          onClick={onMenu}
          aria-label={menuLabel ?? `Opções de ${title}`}
          className="press absolute top-1.5 right-1.5 grid size-11 place-items-center rounded-full text-ink-2"
        >
          <Icon name="more" />
        </button>
      ) : null}
    </div>
  );
}

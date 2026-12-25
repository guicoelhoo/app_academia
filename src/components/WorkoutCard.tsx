// Linha de ficha ou refeição: figura (opcional), nome, detalhe, situação e menu "…".
import type { ReactNode } from "react";
import { Icon } from "./ui/Icon";
import { cx } from "./ui/primitives";

export function WorkoutCard({
  title,
  subtitle,
  figure,
  badge,
  action,
  highlighted,
  selected,
  onOpen,
  onMenu,
}: {
  title: string;
  subtitle: string;
  /** Ex.: a figura com os músculos da ficha. */
  figure?: ReactNode;
  badge?: ReactNode;
  /** Botão próprio à direita, fora do toque que abre a linha. */
  action?: ReactNode;
  /** O treino de hoje: nome em laranja. */
  highlighted?: boolean;
  /** O dia escolhido no calendário. */
  selected?: boolean;
  onOpen: () => void;
  onMenu?: () => void;
}) {
  return (
    <div
      className={cx(
        "flex items-center border-t border-line",
        selected && "-mx-3 rounded-xl border-transparent bg-card-2 px-3",
      )}
    >
      <button
        onClick={onOpen}
        className="press flex min-h-16 min-w-0 flex-1 items-center gap-4 py-3 text-left"
        aria-label={`Abrir ${title}`}
      >
        {figure}
        <span className="grid min-w-0 flex-1 leading-snug">
          <b className={cx("text-lg font-bold", highlighted && "text-acc-2")}>{title}</b>
          <span className="truncate text-sm text-mute">{subtitle}</span>
        </span>
        {badge}
      </button>
      {action}
      {onMenu ? (
        <button
          onClick={onMenu}
          aria-label={`Opções de ${title}`}
          className="press -mr-2.5 grid size-11 flex-none place-items-center text-mute"
        >
          <Icon name="more" size={20} />
        </button>
      ) : null}
    </div>
  );
}

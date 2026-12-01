// Botão de ação flutuante acima da barra de navegação.
import { Icon, type IconName } from "./ui/Icon";
import { cx } from "./ui/primitives";

export function Fab({
  icon = "plus",
  label,
  onClick,
  hidden,
}: {
  icon?: IconName;
  label: string;
  onClick: () => void;
  hidden?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      aria-hidden={hidden || undefined}
      tabIndex={hidden ? -1 : undefined}
      className={cx(
        "press fixed right-[max(16px,calc((100vw-520px)/2+16px))] bottom-[calc(102px+var(--safe-b))] z-[31] grid size-16 place-items-center rounded-full bg-acc text-white shadow-[0_10px_30px_rgb(255_87_34/0.45),0_2px_6px_rgb(0_0_0/0.4)] transition-[transform,opacity] duration-200",
        hidden && "pointer-events-none scale-60 opacity-0",
      )}
    >
      <Icon name={icon} size={30} strokeWidth={2.4} />
    </button>
  );
}

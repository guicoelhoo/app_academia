// Peças básicas: botão, card, chip, título de seção e caixa de seleção.
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Icon } from "./Icon";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
export { cx };

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  block?: boolean;
};

export function Button({
  variant = "secondary",
  size = "md",
  block,
  className,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        "press inline-flex items-center justify-center gap-2 font-bold disabled:opacity-50",
        size === "sm" && "min-h-[44px] rounded-xl px-3.5 text-sm",
        size === "md" && "min-h-12 rounded-2xl px-[18px]",
        size === "lg" && "min-h-[60px] rounded-[20px] px-5 text-lg",
        variant === "primary" && "bg-acc text-white",
        variant === "secondary" && "border border-line-2 bg-card-2 text-ink",
        variant === "ghost" && "text-acc-2",
        variant === "danger" && "text-danger",
        block && "w-full",
        className,
      )}
      {...rest}
    />
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section
      className={cx("grid gap-3.5 rounded-card border border-line bg-card p-[18px]", className)}
    >
      {children}
    </section>
  );
}

export function Chip({ accent, children }: { accent?: boolean; children: ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-bold whitespace-nowrap",
        accent ? "bg-acc-soft text-acc-2" : "bg-tint/7 text-ink-2",
      )}
    >
      {children}
    </span>
  );
}

export function SectionTitle({
  title,
  aside,
  size = "lg",
}: {
  title: string;
  aside?: ReactNode;
  size?: "lg" | "md";
}) {
  return (
    <div className="flex items-baseline justify-between gap-2.5">
      <h2 className={size === "lg" ? "text-2xl" : "text-xl"}>{title}</h2>
      {aside ? <small className="text-sm font-semibold text-mute">{aside}</small> : null}
    </div>
  );
}

/** Linha marcável (série, aquecimento, check do dia). */
export function CheckRow({
  checked,
  onToggle,
  label,
  sub,
  disabled,
  plain,
}: {
  checked: boolean;
  onToggle: () => void;
  label: ReactNode;
  sub?: ReactNode;
  disabled?: boolean;
  /** Opção ligada/desligada: marcada não risca o texto, como numa tarefa feita. */
  plain?: boolean;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={onToggle}
      className="press flex min-h-[52px] w-full items-center gap-3 rounded-2xl border border-line bg-card-2 px-3 py-2.5 text-left disabled:opacity-60"
    >
      <span
        className={cx(
          "grid size-7 flex-none place-items-center rounded-[9px] border-2 transition-colors",
          checked ? "border-acc bg-acc" : "border-dim",
        )}
      >
        {checked ? <Icon name="check" size={18} strokeWidth={3} className="text-white" /> : null}
      </span>
      <span
        className={cx(
          "grid leading-tight",
          checked && !plain && "text-mute line-through decoration-mute/60",
        )}
      >
        <span className="text-[15px] font-semibold">{label}</span>
        {sub ? (
          <small className="text-[13px] font-medium text-mute no-underline">{sub}</small>
        ) : null}
      </span>
    </button>
  );
}

/** Bloco recolhível (details/summary) com a seta que gira ao abrir. */
export function Fold({
  title,
  children,
  onOpen,
}: {
  title: string;
  children: ReactNode;
  onOpen?: () => void;
}) {
  return (
    <details
      className="group rounded-card border border-line bg-card p-5"
      onToggle={onOpen ? (e) => e.currentTarget.open && onOpen() : undefined}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between text-[17px] font-extrabold">
        {title}
        <Icon
          name="down"
          size={20}
          className="text-mute transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="mt-3.5 grid gap-3.5">{children}</div>
    </details>
  );
}

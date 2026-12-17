// Peças básicas: botão, card, chip, título de seção e caixa de seleção.
import type { ButtonHTMLAttributes, ReactNode } from "react";
import Link from "next/link";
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
        size === "md" && "min-h-12 rounded-xl px-[18px]",
        size === "lg" && "min-h-[60px] rounded-xl px-5 text-lg",
        variant === "primary" && "bg-acc text-on-acc",
        variant === "secondary" && "bg-card-2 text-ink",
        variant === "ghost" && "text-ink",
        variant === "danger" && "text-danger",
        block && "w-full",
        className,
      )}
      {...rest}
    />
  );
}

/** Seção da tela: só uma linha em cima, sem caixa. */
export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section className={cx("section grid gap-4 border-t border-line pt-5", className)}>
      {children}
    </section>
  );
}

/** Etiqueta em texto simples (ex.: "Feito"). */
export function Chip({ accent, children }: { accent?: boolean; children: ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap",
        accent ? "text-acc-2" : "text-ink-2",
      )}
    >
      {children}
    </span>
  );
}

export function SectionTitle({ title, aside }: { title: string; aside?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-2.5">
      <h2 className="text-lg">{title}</h2>
      {aside ? <small className="text-sm text-mute">{aside}</small> : null}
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
}: {
  checked: boolean;
  onToggle: () => void;
  label: ReactNode;
  sub?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={onToggle}
      className="press flex min-h-[52px] w-full items-center gap-3 py-2 text-left disabled:opacity-60"
    >
      <span
        className={cx(
          "grid size-7 flex-none place-items-center rounded-md border-[1.5px] transition-colors",
          checked ? "border-acc bg-acc" : "border-dim",
        )}
      >
        {checked ? <Icon name="check" size={18} strokeWidth={3} className="text-on-acc" /> : null}
      </span>
      <span className="grid leading-snug">
        <span className="font-semibold">{label}</span>
        {sub ? <small className="text-sm text-mute">{sub}</small> : null}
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
      className="group border-t border-line"
      onToggle={onOpen ? (e) => e.currentTarget.open && onOpen() : undefined}
    >
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between text-base font-bold">
        {title}
        <Icon
          name="down"
          size={20}
          className="text-mute transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="grid gap-3.5 pt-1 pb-5">{children}</div>
    </details>
  );
}

/** Abas em texto, com um traço embaixo da escolhida (período, tipo de estatística, aparência). */
export function Tabs<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex border-b border-line">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={cx(
            "press -mb-px min-h-11 flex-1 border-b-2 px-1 text-base whitespace-nowrap",
            value === v ? "border-ink font-bold text-ink" : "border-transparent text-mute",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** Linha "nome … valor"; com href, a linha inteira é link. */
export function InfoRow({
  label,
  value,
  href,
}: {
  label: ReactNode;
  value: ReactNode;
  href?: string;
}) {
  const cls = "section flex min-h-13 items-center justify-between gap-4 border-t border-line py-3";
  const body = (
    <>
      <span className="text-mute">{label}</span>
      <span className="flex items-center gap-1 text-right font-semibold tabular-nums">
        {value}
        {href ? <Icon name="right" size={16} className="-mr-1 text-mute" /> : null}
      </span>
    </>
  );
  return href ? (
    <Link href={href} className={cx(cls, "press")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Nome do treino em letra de placar; nomes longos ("Superior A") descem de tamanho e quebram. */
export function Scoreboard({ children, as: Tag = "h2" }: { children: string; as?: "h1" | "h2" }) {
  const size =
    children.length <= 8
      ? "text-[60px] whitespace-nowrap"
      : children.length <= 10
        ? "text-[50px] whitespace-nowrap"
        : "text-[40px]";
  return <Tag className={cx("display text-balance", size)}>{children}</Tag>;
}

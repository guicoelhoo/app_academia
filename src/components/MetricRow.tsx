// Métrica do dia em linha: nome, valor à direita e uma barra fina embaixo. A barra fica clara
// enquanto falta e laranja quando a meta é batida. Com destino (calorias → Nutrição), a linha toda
// é botão.
import type { ReactNode } from "react";
import { Icon } from "./ui/Icon";
import { cx } from "./ui/primitives";

/** Barra fina de progresso; laranja só quando completa. */
export function Bar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <span className="block h-1 overflow-hidden rounded-full bg-card-3">
      <i
        className={cx(
          "block h-full rounded-full transition-[width] duration-500 ease-out",
          pct === 1 ? "bg-acc" : "bg-ink-2",
        )}
        style={{ width: `${pct * 100}%` }}
      />
    </span>
  );
}

export function MetricRow({
  label,
  value,
  max,
  text,
  sub,
  onClick,
}: {
  label: string;
  value: number;
  max: number;
  /** Número principal à direita ("1.450"). */
  text: string;
  /** Complemento à direita ("faltam 650", "na meta"). */
  sub?: string;
  onClick?: () => void;
}) {
  const content = (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <span className="inline-flex items-center gap-1">
          {label}
          {onClick ? <Icon name="right" size={16} className="text-mute" /> : null}
        </span>
        <span className="text-sm whitespace-nowrap text-mute tabular-nums">
          <b className="text-base font-bold text-ink">{text}</b>
          {sub ? <span className="ml-1.5">{sub}</span> : null}
        </span>
      </span>
      <Bar value={value} max={max} />
    </>
  );
  const aria = `${label}: ${text}${sub ? ", " + sub : ""}`;
  const cls = "grid min-h-12 w-full content-center gap-2 text-left";
  return onClick ? (
    <button className={cx(cls, "press")} onClick={onClick} aria-label={aria}>
      {content}
    </button>
  ) : (
    <div className={cls} role="group" aria-label={aria}>
      {content}
    </div>
  );
}

export function MetricList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="grid gap-1">
      {children}
    </section>
  );
}

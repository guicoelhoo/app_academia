// Métrica do dia em linha: ícone, nome, valor à direita e uma barra fina embaixo.
// Substitui os anéis em Treinos; quando tem destino (calorias → Nutrição), a linha inteira é botão.
import type { ReactNode } from "react";
import { Icon, type IconName } from "./ui/Icon";
import { cx } from "./ui/primitives";

export function MetricRow({
  icon,
  label,
  value,
  max,
  text,
  sub,
  onClick,
}: {
  icon: IconName | ReactNode;
  label: string;
  value: number;
  max: number;
  /** Número principal à direita ("1.450"). */
  text: string;
  /** Complemento à direita ("faltam 650", "na meta"). */
  sub?: string;
  onClick?: () => void;
}) {
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const content = (
    <>
      <span className="grid size-5 place-items-center text-acc">
        {typeof icon === "string" ? <Icon name={icon as IconName} size={18} /> : icon}
      </span>
      <span className="grid gap-1.5">
        <span className="flex items-baseline justify-between gap-3">
          <b className="text-[15px] font-semibold">{label}</b>
          <span className="text-sm whitespace-nowrap tabular-nums">
            <b className="font-semibold">{text}</b>
            {sub ? <span className="text-mute"> · {sub}</span> : null}
          </span>
        </span>
        <span className="h-1 overflow-hidden rounded-full bg-card-3">
          <i
            className="block h-full rounded-full bg-acc transition-[width] duration-500 ease-out"
            style={{ width: `${pct * 100}%` }}
          />
        </span>
      </span>
      {onClick ? <Icon name="right" size={16} className="text-dim" /> : <span />}
    </>
  );
  const aria = `${label}: ${text}${sub ? ", " + sub : ""}`;
  const cls = "grid min-h-12 grid-cols-[20px_1fr_16px] items-center gap-3 text-left";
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

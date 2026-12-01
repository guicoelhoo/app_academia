// Anel de progresso (porte do ProgressRing do legado) e a fileira de 4 anéis ligados por uma linha.
import type { ReactNode } from "react";
import { cx } from "./ui/primitives";

type RingProps = {
  label: string;
  value: number;
  max: number;
  /** Texto no centro do anel. */
  text: string;
  /** Linha abaixo ("faltam 400", "na meta"). */
  sub?: string;
  onClick?: () => void;
};

export function ProgressRing({ label, value, max, text, sub, onClick }: RingProps) {
  const r = 32,
    C = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const content = (
    <>
      <span className="text-[13px] font-bold text-ink-2">{label}</span>
      <span className="relative size-[76px] max-w-full max-[380px]:size-16">
        <svg viewBox="0 0 76 76" className="size-full -rotate-90" aria-hidden="true">
          <circle cx="38" cy="38" r={r} fill="var(--bg)" stroke="var(--card-3)" strokeWidth="7" />
          <circle
            cx="38"
            cy="38"
            r={r}
            fill="none"
            stroke="var(--acc)"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - pct)}
            className="transition-[stroke-dashoffset] duration-500 ease-out"
          />
        </svg>
        <span className="absolute inset-0 grid place-items-center text-[17px] font-extrabold tracking-tight max-[380px]:text-[15px]">
          {text}
        </span>
      </span>
      <span
        className={cx(
          "text-xs whitespace-nowrap",
          pct >= 1 ? "font-bold text-ink-2" : "font-semibold text-mute",
        )}
      >
        {sub}
      </span>
    </>
  );
  const aria = `${label}: ${text}${sub ? ", " + sub : ""}`;
  const cls = "relative z-[1] grid justify-items-center gap-1.5 text-center";
  return onClick ? (
    <button className={cx(cls, "press")} onClick={onClick} aria-label={aria}>
      {content}
    </button>
  ) : (
    <div className={cls} aria-label={aria} role="group">
      {content}
    </div>
  );
}

export function RingRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="relative grid grid-cols-4 gap-1.5 pt-0.5">
      <span
        aria-hidden="true"
        className="absolute top-[62px] right-[12.5%] left-[12.5%] h-0.5 bg-[linear-gradient(90deg,var(--card-3),var(--card-3),var(--card-3))] max-[380px]:top-[56px]"
      />
      {children}
    </section>
  );
}

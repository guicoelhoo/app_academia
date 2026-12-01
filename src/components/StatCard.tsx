// Card do grid 2×2 do Progresso: título, número à direita, gráfico e rodapé.
import type { ReactNode } from "react";

export function StatCard({
  title,
  value,
  unit,
  children,
  foot,
}: {
  title: string;
  value?: ReactNode;
  unit?: string;
  children: ReactNode;
  foot?: ReactNode;
}) {
  return (
    <article className="grid min-h-[220px] grid-rows-[auto_1fr_auto] gap-2.5 rounded-[26px] border border-line-2 bg-[rgb(20_20_22/0.92)] p-4">
      <h4 className="flex items-baseline justify-between gap-1.5 text-base font-bold tracking-normal">
        {title}
        {value != null ? (
          <span>
            <b className="text-[22px] font-black">{value}</b>
            {unit ? (
              <small className="ml-1 text-[13px] font-semibold text-ink-2">{unit}</small>
            ) : null}
          </span>
        ) : null}
      </h4>
      <div className="relative min-h-[110px]">{children}</div>
      <p className="text-[13px] font-semibold text-ink-2">{foot}</p>
    </article>
  );
}

/** Barras "fantasma" para quando ainda não há dados (o gráfico vazio continua com forma). */
export function GhostBars() {
  const h = [3, 5, 4, 7, 5, 9, 6, 4, 7, 5, 4, 6, 4, 3];
  return (
    <div className="flex h-full items-end gap-[3px]" aria-hidden="true">
      {h.map((v, n) => (
        <i
          key={n}
          className="min-h-1 flex-1 rounded-t-md rounded-b-[3px] bg-[#262628]"
          style={{ height: `${v * 10}%` }}
        />
      ))}
    </div>
  );
}

export function Bars({
  values,
  max,
  dimBelow,
}: {
  values: number[];
  max?: number;
  dimBelow?: number;
}) {
  const m = Math.max(1, max ?? 0, ...values);
  return (
    <div className="flex h-full items-end gap-[3px]" aria-hidden="true">
      {values.map((v, n) => (
        <i
          key={n}
          className="min-h-1 flex-1 rounded-t-md rounded-b-[3px]"
          style={{
            height: `${Math.max(4, (v / m) * 100)}%`,
            background: v ? "var(--acc)" : "#262628",
            opacity: dimBelow != null && v && v < dimBelow ? 0.45 : 1,
          }}
        />
      ))}
    </div>
  );
}

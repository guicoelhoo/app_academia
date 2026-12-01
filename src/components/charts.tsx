// Gráficos em SVG próprio (porte de lineSVG, ghostWave, bodySVG e do donut do legado).
import { useId } from "react";

export type Pt = { x: number; y: number };

/** Linha suave com área sob a curva; escala no eixo X vai de 0 a xMax. */
export function LineChart({
  pts,
  W = 340,
  H = 220,
  xMax = 1,
  fill,
  refLine,
  stroke = 3,
  dot = 4,
}: {
  pts: Pt[];
  W?: number;
  H?: number;
  xMax?: number;
  fill?: boolean;
  refLine?: number;
  stroke?: number;
  dot?: number;
}) {
  const id = useId();
  const ys = pts.map((p) => p.y);
  let lo = Math.min(...ys),
    hi = Math.max(...ys);
  if (refLine != null) {
    lo = Math.min(lo, refLine);
    hi = Math.max(hi, refLine);
  }
  if (hi - lo < 1e-6) {
    hi += 1;
    lo -= 1;
  }
  const pl = 4,
    pr = 4,
    pt = 14,
    pb = 10;
  const X = (x: number) => pl + (x / (xMax || 1)) * (W - pl - pr);
  const Y = (y: number) => pt + (1 - (y - lo) / (hi - lo)) * (H - pt - pb);
  let d = "";
  pts.forEach((p, n) => {
    if (!n) {
      d = `M${X(p.x)},${Y(p.y)}`;
      return;
    }
    const a = pts[n - 1],
      mx = (X(a.x) + X(p.x)) / 2;
    d += ` C${mx},${Y(a.y)} ${mx},${Y(p.y)} ${X(p.x)},${Y(p.y)}`;
  });
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="absolute inset-0 size-full overflow-visible"
    >
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#FF5722" stopOpacity=".35" />
          <stop offset="1" stopColor="#FF5722" stopOpacity="0" />
        </linearGradient>
      </defs>
      {refLine != null ? (
        <line
          x1="0"
          x2={W}
          y1={Y(refLine)}
          y2={Y(refLine)}
          stroke="var(--dim)"
          strokeDasharray="3 6"
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
      {fill && pts.length ? (
        <path
          d={`${d} L${X(pts[pts.length - 1].x)},${H} L${X(pts[0].x)},${H}Z`}
          fill={`url(#${id})`}
        />
      ) : null}
      <path
        d={d}
        fill="none"
        stroke="#FF5722"
        strokeWidth={stroke}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      {pts.length < 20
        ? pts.map((p, n) => (
            <circle
              key={n}
              cx={X(p.x)}
              cy={Y(p.y)}
              r={dot}
              fill="#FF5722"
              stroke="var(--bg)"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          ))
        : null}
    </svg>
  );
}

/** Onda tracejada para gráficos ainda sem dados (o espaço mantém a forma). */
export function GhostWave({
  W = 300,
  H = 110,
  stroke = 3,
}: {
  W?: number;
  H?: number;
  stroke?: number;
}) {
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="absolute inset-0 size-full"
    >
      <path
        d={`M0 ${H * 0.8} C ${W * 0.15} ${H * 0.8},${W * 0.22} ${H * 0.25},${W * 0.38} ${H * 0.3} S ${W * 0.55} ${H * 0.78},${W * 0.7} ${H * 0.6} ${W * 0.85} ${H * 0.05},${W} ${H * 0.15}`}
        fill="none"
        stroke="var(--ghost)"
        strokeWidth={stroke}
        strokeDasharray="7 9"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** Mapa do corpo, frente ou costas; `load` vai de 0 a 1 por grupo muscular. */
export function BodyMap({ back, load }: { back?: boolean; load: Record<string, number> }) {
  const f = (g: string) => {
    const v = load[g] || 0;
    return v ? `rgba(255,87,34,${0.25 + v * 0.75})` : "var(--fig)";
  };
  const base = "var(--card-3)";
  return (
    <svg viewBox="0 0 100 152" aria-hidden="true" className="h-[118px] w-full">
      <circle cx="50" cy="12" r="8" fill={base} />
      <path d="M36 26h28l-2 10H38z" fill={f("Ombros")} />
      {back ? (
        <>
          <path d="M37 34h26l-3 26H40z" fill={f("Costas")} />
          <path d="M41 60h18v10H41z" fill={f("Lombar")} />
          <path d="M27 30l9-4 2 10-5 22h-7z" fill={f("Tríceps")} />
          <path d="M73 30l-9-4-2 10 5 22h7z" fill={f("Tríceps")} />
          <path d="M26 58h7l-2 26h-6z" fill={base} />
          <path d="M74 58h-7l2 26h6z" fill={base} />
          <path d="M39 71h22v14H39z" fill={f("Glúteo")} />
          <path d="M39 86h10l-1 28h-9z" fill={f("Posterior")} />
          <path d="M61 86H51l1 28h9z" fill={f("Posterior")} />
          <path d="M40 116h8l-1 34h-6z" fill={f("Panturrilha")} />
          <path d="M60 116h-8l1 34h6z" fill={f("Panturrilha")} />
        </>
      ) : (
        <>
          <path d="M38 34h24v14H38z" fill={f("Peito")} />
          <path d="M40 49h20v24H40z" fill={f("Abdômen")} />
          <path d="M27 30l9-4 2 10-5 22h-7z" fill={f("Ombros")} opacity=".9" />
          <path d="M73 30l-9-4-2 10 5 22h7z" fill={f("Ombros")} opacity=".9" />
          <path d="M26 58h7l-2 26h-6z" fill={base} />
          <path d="M74 58h-7l2 26h6z" fill={base} />
          <path d="M27 40h8l-2 17h-7z" fill={f("Bíceps")} />
          <path d="M73 40h-8l2 17h7z" fill={f("Bíceps")} />
          <path d="M39 74h10l-1 40h-9z" fill={f("Quadríceps")} />
          <path d="M61 74H51l1 40h9z" fill={f("Quadríceps")} />
          <path d="M40 116h8l-1 34h-6z" fill={base} />
          <path d="M60 116h-8l1 34h6z" fill={base} />
        </>
      )}
    </svg>
  );
}

/** Rosca de macros (proteína, carboidrato, gordura em kcal). */
export function MacroDonut({
  parts,
  className = "size-24",
}: {
  parts: { value: number; color: string }[];
  className?: string;
}) {
  const tot = parts.reduce((a, p) => a + p.value, 0);
  const C = 2 * Math.PI * 36;
  let off = 0;
  return (
    <svg viewBox="0 0 100 100" className={`${className} -rotate-90`} aria-hidden="true">
      {tot ? (
        parts.map((p, n) => {
          const l = (p.value / tot) * C;
          const el = (
            <circle
              key={n}
              cx="50"
              cy="50"
              r="36"
              fill="none"
              stroke={p.color}
              strokeWidth="12"
              strokeDasharray={`${l} ${C - l}`}
              strokeDashoffset={-off}
            />
          );
          off += l;
          return el;
        })
      ) : (
        <circle cx="50" cy="50" r="36" fill="none" stroke="var(--card-3)" strokeWidth="12" />
      )}
    </svg>
  );
}

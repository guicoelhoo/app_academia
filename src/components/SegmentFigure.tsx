// Figura de frente com as 5 regiões da bioimpedância segmentada (braços, tronco e pernas).
// A cor de cada região acompanha o valor (mais escuro = menos, mais laranja = mais), e os números
// ficam dos lados, como no relatório: esquerda do corpo à esquerda da tela.
import type { Region } from "@/domain/bodyScan";
import { nf } from "@/domain/format";

const SHAPES: Record<Region, string> = {
  la: "M27 31l9-4 2 10-4 28-4 18h-7l2-20z",
  ra: "M73 31l-9-4-2 10 4 28 4 18h7l-2-20z",
  tr: "M37 26h26l2 12-3 26 1 10H37l1-10-3-26z",
  ll: "M37 75h12l-1 40-1 33h-8l-1-33z",
  rl: "M63 75H51l1 40 1 33h8l1-33z",
};

export function SegmentFigure({
  values,
  unit = "kg",
}: {
  values: Partial<Record<Region, number>>;
  unit?: string;
}) {
  const nums = Object.values(values).filter((v): v is number => v != null);
  const max = Math.max(1e-6, ...nums);
  const fill = (r: Region) => {
    const v = values[r];
    return v == null ? "#2A2A2E" : `rgba(255,87,34,${0.18 + (v / max) * 0.72})`;
  };
  const label = (r: Region) =>
    values[r] == null ? "—" : `${nf(values[r]!, 1)}${unit ? " " + unit : ""}`;
  const side = "grid content-between text-[15px] font-bold tabular-nums";
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-3">
      <div className={side}>
        <span>
          {label("la")}
          <small className="block text-xs font-semibold text-mute">braço esq.</small>
        </span>
        <span>
          {label("ll")}
          <small className="block text-xs font-semibold text-mute">perna esq.</small>
        </span>
      </div>
      <div className="grid justify-items-center gap-1.5">
        <svg viewBox="0 0 100 152" className="h-[190px] w-[110px]" aria-hidden="true">
          <circle cx="50" cy="13" r="9" fill="#2A2A2E" />
          {(Object.keys(SHAPES) as Region[]).map((r) => (
            <path key={r} d={SHAPES[r]} fill={fill(r)} />
          ))}
        </svg>
        <span className="text-center text-[15px] font-bold tabular-nums">
          {label("tr")}
          <small className="block text-xs font-semibold text-mute">tronco</small>
        </span>
      </div>
      <div className={side + " text-right"}>
        <span>
          {label("ra")}
          <small className="block text-xs font-semibold text-mute">braço dir.</small>
        </span>
        <span>
          {label("rl")}
          <small className="block text-xs font-semibold text-mute">perna dir.</small>
        </span>
      </div>
    </div>
  );
}

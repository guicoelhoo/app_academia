// Figura de frente com as 5 regiões da bioimpedância segmentada (braços, tronco e pernas).
// Figura neutra; em laranja só o lado maior quando os lados diferem. Os números ficam dos lados,
// como no relatório: esquerda do corpo à esquerda da tela.
import type { Region } from "@/domain/bodyScan";
import { nf } from "@/domain/format";

const SHAPES: Record<Region, string> = {
  la: "M28 29a4 4 0 0 1 5 3l-1 29-2 21a3 3 0 0 1-6 0l1-22z",
  ra: "M72 29a4 4 0 0 0-5 3l1 29 2 21a3 3 0 0 0 6 0l-1-22z",
  tr: "M40 25h20a5 5 0 0 1 5 5l-2 32 1 12H36l1-12-2-32a5 5 0 0 1 5-5z",
  ll: "M37 77h12l-1 38-1 32a3 3 0 0 1-6 0l-3-32z",
  rl: "M63 77H51l1 38 1 32a3 3 0 0 0 6 0l3-32z",
};

export function SegmentFigure({
  values,
  highlight = [],
  unit = "kg",
}: {
  values: Partial<Record<Region, number>>;
  /** Regiões em destaque (o lado maior quando braços ou pernas diferem). */
  highlight?: Region[];
  unit?: string;
}) {
  const fill = (r: Region) => (highlight.includes(r) ? "var(--acc)" : "var(--fig)");
  const hl = (r: Region) => (highlight.includes(r) ? "text-acc-2" : undefined);
  const label = (r: Region) =>
    values[r] == null ? "—" : `${nf(values[r]!, 1)}${unit ? " " + unit : ""}`;
  const side = "grid content-between text-[15px] font-bold tabular-nums";
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-3">
      <div className={side}>
        <span>
          <span className={hl("la")}>{label("la")}</span>
          <small className="block text-xs font-semibold text-mute">braço esq.</small>
        </span>
        <span>
          <span className={hl("ll")}>{label("ll")}</span>
          <small className="block text-xs font-semibold text-mute">perna esq.</small>
        </span>
      </div>
      <div className="grid justify-items-center gap-1.5">
        <svg viewBox="0 0 100 152" className="h-[190px] w-[110px]" aria-hidden="true">
          <circle cx="50" cy="13" r="9" fill="var(--fig)" />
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
          <span className={hl("ra")}>{label("ra")}</span>
          <small className="block text-xs font-semibold text-mute">braço dir.</small>
        </span>
        <span>
          <span className={hl("rl")}>{label("rl")}</span>
          <small className="block text-xs font-semibold text-mute">perna dir.</small>
        </span>
      </div>
    </div>
  );
}

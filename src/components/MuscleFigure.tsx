// Figura do corpo com o músculo trabalhado em laranja (frente ou costas). Desenhada pelo app, sem
// imagem: vale para qualquer exercício da biblioteca ou criado pela pessoa, porque usa só o grupo.
// Decorativa (aria-hidden): o nome do grupo sempre aparece em texto ao lado.
import type { MuscleGroup } from "@/domain/program/schema";
import { cx } from "./ui/primitives";

type View = "front" | "back";
type Part =
  "delt" | "chest" | "abs" | "arm" | "fore" | "hip" | "thigh" | "shin" | "back" | "lower" | "glute";

/** Onde cada grupo aparece. Cardio = pernas, o que mais trabalha na esteira, bike e escada. */
const WHERE: Record<MuscleGroup, { view: View; parts: Part[] }> = {
  Peito: { view: "front", parts: ["chest"] },
  Ombros: { view: "front", parts: ["delt"] },
  Bíceps: { view: "front", parts: ["arm"] },
  Abdômen: { view: "front", parts: ["abs"] },
  Quadríceps: { view: "front", parts: ["thigh"] },
  Cardio: { view: "front", parts: ["thigh", "shin"] },
  Costas: { view: "back", parts: ["back"] },
  Tríceps: { view: "back", parts: ["arm"] },
  Lombar: { view: "back", parts: ["lower"] },
  Glúteo: { view: "back", parts: ["glute"] },
  Posterior: { view: "back", parts: ["thigh"] },
  Panturrilha: { view: "back", parts: ["shin"] },
};

// viewBox 0 0 48 100. Pares (esquerda/direita) espelhados em x = 24.
type Shape = { part: Part | null; d: string };
const pair = (part: Part | null, x: number, y: number, w: number, h: number, r: number) => [
  { part, d: rect(x, y, w, h, r) },
  { part, d: rect(48 - x - w, y, w, h, r) },
];
function rect(x: number, y: number, w: number, h: number, r: number) {
  return `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1-${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1-${r}-${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r}-${r}z`;
}

const COMMON: Shape[] = [
  { part: null, d: "M24 1.5a5.5 5.5 0 1 1 0 11a5.5 5.5 0 1 1 0-11z" },
  { part: null, d: rect(21.5, 12, 5, 4, 1.5) },
  ...pair("delt", 8.6, 15.6, 8.4, 8, 4),
  ...pair("arm", 8.2, 24.4, 5, 11.6, 2.5),
  ...pair("fore", 6.8, 37, 4.6, 12.5, 2.3),
  ...pair("shin", 16.8, 74, 6, 21, 3),
];

const FRONT: Shape[] = [
  ...COMMON,
  ...pair("chest", 15.6, 16.4, 8, 10, 3),
  { part: "abs", d: rect(17.2, 27.4, 13.6, 16.6, 3) },
  { part: "hip", d: rect(16.6, 45, 14.8, 6.5, 3) },
  ...pair("thigh", 16, 50.5, 7.4, 22, 3.5),
];

const BACK: Shape[] = [
  ...COMMON,
  {
    part: "back",
    d: "M18.6 16.4h10.8q3 0 3 3l-1.6 15q-.4 3.6-3.4 3.6h-6.8q-3 0-3.4-3.6l-1.6-15q0-3 3-3z",
  },
  { part: "lower", d: rect(18.6, 39, 10.8, 5.6, 2.4) },
  ...pair("glute", 16.2, 45.6, 7.6, 9, 3.6),
  ...pair("thigh", 16, 55.6, 7.4, 17, 3.5),
];

const LOWER: Part[] = ["hip", "glute", "thigh", "shin"];

export function viewOf(groups: readonly MuscleGroup[]): View {
  const back = groups.filter((g) => WHERE[g]?.view === "back").length;
  return back > groups.length - back ? "back" : "front";
}

/** Os traços da figura e quais ficam em destaque, para desenhar fora do React (shareCard.ts). */
export function figurePaths(groups: readonly MuscleGroup[], view: View) {
  const on = new Set(groups.filter((g) => WHERE[g]?.view === view).flatMap((g) => WHERE[g].parts));
  return (view === "front" ? FRONT : BACK).map((s) => ({
    d: s.d,
    on: !!s.part && on.has(s.part),
  }));
}

export function MuscleFigure({
  groups,
  view,
  zoom,
  load,
  className,
}: {
  groups: readonly MuscleGroup[];
  /** Sem view: o lado onde está a maioria dos grupos. */
  view?: View;
  /** Mostra só a metade do corpo onde está o músculo (tronco ou pernas), maior. */
  zoom?: boolean;
  /** Intensidade por grupo, de 0 a 1 (no lugar de aceso ou apagado). */
  load?: Partial<Record<MuscleGroup, number>>;
  className?: string;
}) {
  const v = view ?? viewOf(groups);
  const on = new Set(groups.filter((g) => WHERE[g]?.view === v).flatMap((g) => WHERE[g].parts));
  const heat = new Map<Part, number>();
  for (const [g, n] of Object.entries(load ?? {}) as [MuscleGroup, number][])
    if (g !== "Cardio" && WHERE[g]?.view === v)
      for (const part of WHERE[g].parts) heat.set(part, Math.max(heat.get(part) ?? 0, n));
  const fill = (part: Part | null) => {
    const n = part ? heat.get(part) : undefined;
    if (n) return `color-mix(in srgb, var(--acc) ${Math.round(30 + n * 70)}%, var(--fig))`;
    return part && on.has(part) ? "var(--acc)" : "var(--fig)";
  };
  const legs = [...on].some((p) => LOWER.includes(p));
  const box = !zoom ? "0 0 48 100" : legs ? "6 44 36 52" : "3 12 42 38";
  return (
    <svg viewBox={box} aria-hidden="true" className={cx("h-full w-auto", className)} data-view={v}>
      {(v === "front" ? FRONT : BACK).map((s, n) => (
        <path key={n} d={s.d} fill={fill(s.part)} />
      ))}
    </svg>
  );
}

/** Miniatura quadrada usada nas listas de exercícios. */
export function MuscleThumb({ group, size = "md" }: { group: MuscleGroup; size?: "sm" | "md" }) {
  return (
    <span
      className={cx(
        "grid flex-none place-items-center overflow-hidden rounded-xl bg-card-2 p-1",
        size === "md" ? "size-12" : "size-10",
      )}
    >
      <MuscleFigure groups={[group]} zoom />
    </span>
  );
}

/** Frente e costas lado a lado, com todos os grupos de uma ficha. */
export function MusclePair({
  groups,
  className,
}: {
  groups: readonly MuscleGroup[];
  className?: string;
}) {
  return (
    <span className={cx("flex h-[72px] items-stretch gap-1.5", className)}>
      <MuscleFigure groups={groups} view="front" />
      <MuscleFigure groups={groups} view="back" />
    </span>
  );
}

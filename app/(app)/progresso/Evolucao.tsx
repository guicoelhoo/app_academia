"use client";
// Progresso → Força estimada e séries por músculo na semana do bloco.
import { useMemo, useState } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { LineChart } from "@/components/charts";
import { Icon } from "@/components/ui/Icon";
import { Card, SectionTitle, cx } from "@/components/ui/primitives";
import { diffDays } from "@/domain/dates";
import { fmt, nf } from "@/domain/format";
import { muscleSets, strength, type Strength } from "@/domain/insights";
import type { Training } from "@/store/useTraining";

const pct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${nf(Math.abs(v) * 100)}%`;

export function Forca({ t }: { t: Training }) {
  const { program, logs } = t;
  const list = useMemo(() => strength(program, logs.sessions), [program, logs.sessions]);
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const shown = list.find((x) => x.id === open);
  return (
    <Card>
      <SectionTitle title="Força estimada" aside="1 repetição" size="md" />
      {list.length ? (
        <ul className="grid">
          {(all ? list : list.slice(0, 5)).map((x) => (
            <li key={x.id} className="border-t border-line first:border-t-0">
              <button
                onClick={() => setOpen(x.id)}
                className="press grid w-full grid-cols-[1fr_72px_auto_16px] items-center gap-3 py-3 text-left"
              >
                <span className="text-[15px] leading-tight font-semibold">{x.name}</span>
                <span className="relative h-8">
                  {x.points.length > 1 ? <Chart x={x} small /> : null}
                </span>
                <span className="grid justify-items-end leading-tight tabular-nums">
                  <b className="display text-[24px]">
                    {nf(x.now)} <small className="text-[13px] text-mute">kg</small>
                  </b>
                  {x.change != null ? (
                    <small
                      className={cx(
                        "text-[13px] font-semibold",
                        x.change > 0 ? "text-acc-2" : "text-mute",
                      )}
                    >
                      {pct(x.change)}
                    </small>
                  ) : null}
                </span>
                <Icon name="right" size={16} className="text-dim" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-mute">Anote a carga dos exercícios principais e a força aparece aqui.</p>
      )}
      {list.length > 5 ? (
        <button
          onClick={() => setAll(!all)}
          aria-expanded={all}
          className="press min-h-11 justify-self-start text-sm font-semibold text-acc-2"
        >
          {all ? "Mostrar menos" : `Ver todos os ${list.length}`}
        </button>
      ) : null}
      <BottomSheet open={!!shown} onClose={() => setOpen(null)} title={shown?.name ?? ""}>
        {shown ? (
          <div className="grid gap-4">
            {shown.points.length > 1 ? (
              <div className="relative h-44">
                <Chart x={shown} />
              </div>
            ) : null}
            <table className="w-full text-sm tabular-nums">
              <thead>
                <tr className="text-left text-[13px] text-mute">
                  <th className="py-1 font-semibold">Dia</th>
                  <th className="py-1 font-semibold">Série</th>
                  <th className="py-1 text-right font-semibold">Estimativa</th>
                </tr>
              </thead>
              <tbody>
                {[...shown.points].reverse().map((p) => (
                  <tr key={p.date} className="border-t border-line">
                    <td className="py-2">{fmt(p.date)}</td>
                    <td className="py-2">
                      {nf(p.w, 1)} kg × {p.r}
                    </td>
                    <td className="py-2 text-right font-semibold">{nf(p.max)} kg</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-[13px] text-mute">
              É uma conta com a carga, as repetições e o RPE da ficha: quanto você levantaria uma
              única vez. Serve para ver a tendência. Não é para testar na academia. A semana leve
              fica de fora.
            </p>
          </div>
        ) : null}
      </BottomSheet>
    </Card>
  );
}

function Chart({ x, small }: { x: Strength; small?: boolean }) {
  const first = x.points[0].date;
  const pts = x.points.map((p) => ({ x: diffDays(first, p.date), y: p.max }));
  return (
    <LineChart
      pts={pts}
      xMax={pts[pts.length - 1].x}
      fill={!small}
      {...(small ? { W: 72, H: 32, stroke: 2, dot: 0 } : { H: 176 })}
    />
  );
}

export function SeriesPorMusculo({ t }: { t: Training }) {
  const { program, logs, week } = t;
  const list = useMemo(
    () => muscleSets(program, logs.sessions, week),
    [program, logs.sessions, week],
  );
  return (
    <Card>
      <SectionTitle title="Séries por músculo" aside={`semana ${week + 1}`} size="md" />
      <ul className="grid gap-3">
        {list.map((x) => (
          <li
            key={x.group}
            className="grid gap-1.5"
            aria-label={`${x.group}: ${x.done} de ${x.planned} séries`}
          >
            <span className="flex items-baseline justify-between gap-3 text-[15px]">
              <b className="font-semibold">{x.group}</b>
              <span className="text-sm text-mute tabular-nums">
                <b className="font-semibold text-ink">{x.done}</b> de {x.planned}
              </span>
            </span>
            <span className="h-1 overflow-hidden rounded-full bg-card-3">
              <i
                className="block h-full rounded-full bg-acc"
                style={{ width: `${Math.min(1, x.done / x.planned) * 100}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
      <p className="text-[13px] text-mute">
        A meta é a da sua ficha nesta semana do bloco
        {week === 3 ? ", que é mais leve de propósito." : "."}
      </p>
    </Card>
  );
}

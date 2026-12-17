"use client";
// Progresso → Conquistas: o que já foi ganho e a próxima de cada tipo, com o quanto falta.
import { useMemo, useState } from "react";
import { Medal } from "@/components/Recap";
import { Card, SectionTitle } from "@/components/ui/primitives";
import { nf } from "@/domain/format";
import { achievements } from "@/domain/recap";
import type { Training } from "@/store/useTraining";

export function Conquistas({ t }: { t: Training }) {
  const { program, logs } = t;
  const [all, setAll] = useState(false);
  const list = useMemo(
    () => achievements(program, logs.sessions, logs.prs),
    [program, logs.sessions, logs.prs],
  );
  const earned = list.filter((a) => a.earned);
  // Só a próxima de cada tipo: a lista inteira de metas distantes desanima.
  const next = list.filter(
    (a, n) => !a.earned && list.findIndex((b) => kind(b.id) === kind(a.id) && !b.earned) === n,
  );
  const shown = all ? earned : earned.slice(-4);
  return (
    <Card>
      <SectionTitle title="Conquistas" aside={`${earned.length} de ${list.length}`} size="md" />
      {earned.length ? (
        <ul className="grid grid-cols-2 gap-2">
          {shown.map((a) => (
            <li
              key={a.id}
              className="grid grid-cols-[40px_1fr] items-center gap-2.5 rounded-2xl bg-card-2 p-2.5"
            >
              <Medal earned />
              <b className="text-sm leading-tight font-semibold">{a.title}</b>
            </li>
          ))}
        </ul>
      ) : null}
      {earned.length > 4 ? (
        <button
          onClick={() => setAll(!all)}
          aria-expanded={all}
          className="press min-h-11 justify-self-start text-sm font-semibold text-acc-2"
        >
          {all ? "Mostrar menos" : `Ver todas as ${earned.length}`}
        </button>
      ) : null}
      {next.length ? (
        <ul className="grid gap-3.5" aria-label="Próximas conquistas">
          {next.map((a) => (
            <li key={a.id} className="grid grid-cols-[40px_1fr] items-center gap-3">
              <Medal earned={false} />
              <span className="grid gap-1">
                <span className="flex items-baseline justify-between gap-3">
                  <b className="text-[15px] font-semibold">{a.title}</b>
                  <small className="text-[13px] whitespace-nowrap text-mute tabular-nums">
                    {a.goal >= 10_000
                      ? `${nf(a.have / 1000, 1)} de ${nf(a.goal / 1000)} t`
                      : `${a.have} de ${a.goal}`}
                  </small>
                </span>
                <small className="text-[13px] text-mute">{a.text}</small>
                <span className="h-1 overflow-hidden rounded-full bg-card-3">
                  <i
                    className="block h-full rounded-full bg-acc"
                    style={{ width: `${(a.have / a.goal) * 100}%` }}
                  />
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}

const kind = (id: string) => id.split("-")[0];

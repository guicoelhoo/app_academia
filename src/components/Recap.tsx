"use client";
// Conteúdo das folhas "Treino concluído" e "Retrospectiva do bloco": a imagem de compartilhar e o
// que ela não mostra (conquistas, comparação com o treino anterior).
import { useMemo } from "react";
import { fmt, nf } from "@/domain/format";
import type { Program } from "@/domain/program/schema";
import { blockRecap, earnedBy, workoutRecap, type Achievement } from "@/domain/recap";
import type { PrRecord, Sessions } from "@/domain/types";
import type { CardData } from "@/lib/shareCard";
import { ShareImage } from "./ShareImage";
import { Icon } from "./ui/Icon";
import { cx } from "./ui/primitives";

const volume = (kg: number) => (kg >= 10_000 ? `${nf(kg / 1000, 1)} t` : `${nf(kg)} kg`);

export function Medal({ earned, size = "md" }: { earned: boolean; size?: "md" | "lg" }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "grid flex-none place-items-center rounded-full",
        size === "lg" ? "size-12" : "size-10",
        earned ? "bg-acc text-white" : "border-2 border-dashed border-line-2 text-dim",
      )}
    >
      <Icon name="trophy" size={size === "lg" ? 24 : 20} />
    </span>
  );
}

export function WorkoutRecapView({
  program,
  sessions,
  prs,
  i,
}: {
  program: Program;
  sessions: Sessions;
  prs: Record<string, PrRecord | undefined>;
  i: number;
}) {
  const r = useMemo(() => workoutRecap(program, sessions, prs, i), [program, sessions, prs, i]);
  const won = useMemo(() => earnedBy(program, sessions, prs, i), [program, sessions, prs, i]);
  const card = useMemo<CardData | null>(
    () =>
      r && {
        eyebrow: `${fmt(r.date)} · semana ${r.week + 1}`,
        title: r.name,
        groups: r.groups,
        stats: [
          ...(r.volume ? [{ value: volume(r.volume), label: "volume" }] : []),
          { value: String(r.sets.done), label: r.sets.done === 1 ? "série" : "séries" },
          ...(r.minutes ? [{ value: `${r.minutes} min`, label: "duração" }] : []),
        ],
        linesTitle: r.records.length > 1 ? "Recordes" : "Recorde",
        lines: r.records.map((x) => ({ label: x.name, value: `${nf(x.w, 1)} kg` })),
      },
    [r],
  );
  if (!r || !card) return null;
  return (
    <div className="grid gap-4">
      {won.length ? (
        <ul className="grid gap-2">
          {won.map((a: Achievement) => (
            <li
              key={a.id}
              className="grid grid-cols-[48px_1fr] items-center gap-3 rounded-2xl bg-acc-soft p-3"
            >
              <Medal earned size="lg" />
              <span className="grid leading-tight">
                <small className="text-[13px] font-semibold text-acc-ink">Nova conquista</small>
                <b className="text-[17px]">{a.title}</b>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {r.volumeDiff != null && (r.volumeDiff > 0 || r.week === 3) ? (
        <p className="text-ink-2">
          {r.volumeDiff > 0
            ? `${volume(r.volumeDiff)} a mais que no último ${r.name}.`
            : "Semana leve: o volume menor é de propósito."}
        </p>
      ) : null}
      <ShareImage
        data={card}
        file={`brasa-treino-${r.date}.png`}
        alt={`${r.name}, ${fmt(r.date)}: ${card.stats.map((s) => `${s.value} ${s.label}`).join(", ")}`}
      />
    </div>
  );
}

export function BlockRecapView({ program, sessions }: { program: Program; sessions: Sessions }) {
  const r = useMemo(() => blockRecap(program, sessions), [program, sessions]);
  const card = useMemo<CardData | null>(() => {
    if (!r) return null;
    const up = r.loads.filter((l) => l.best > l.first);
    return {
      eyebrow: `${fmt(r.from)} a ${fmt(r.to)}`,
      title: r.mains.done === r.mains.total ? "Bloco completo" : "Meu bloco",
      groups: r.groups,
      stats: [
        { value: String(r.count), label: r.count === 1 ? "treino" : "treinos" },
        ...(r.volume ? [{ value: volume(r.volume), label: "levantadas" }] : []),
        ...(r.top
          ? [{ value: String(r.top.sets), label: `séries de ${r.top.group.toLowerCase()}` }]
          : []),
      ],
      linesTitle: "O que mais subiu",
      lines: up
        .slice(0, 3)
        .map((l) => ({ label: l.name, value: `${nf(l.first, 1)} → ${nf(l.best, 1)} kg` })),
    };
  }, [r]);
  if (!r || !card) return <p className="text-mute">Nenhum treino concluído neste bloco.</p>;
  return (
    <div className="grid gap-4">
      <p className="text-ink-2">
        {r.mains.done === r.mains.total
          ? `Você fez todos os ${r.mains.total} treinos principais.`
          : `${r.mains.done} de ${r.mains.total} treinos principais.`}
      </p>
      <ShareImage
        data={card}
        file={`brasa-bloco-${r.to}.png`}
        alt={`Bloco de ${fmt(r.from)} a ${fmt(r.to)}: ${card.stats.map((s) => `${s.value} ${s.label}`).join(", ")}`}
      />
    </div>
  );
}

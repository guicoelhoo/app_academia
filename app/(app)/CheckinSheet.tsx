"use client";
// Diário de domingo: 3 perguntas e um resumo da semana em números (sem voz de técnico).
import { useState } from "react";
import { Button } from "@/components/ui/primitives";
import { nf } from "@/domain/format";
import { codeAt } from "@/domain/program/calendar";
import type { MealsDay } from "@/domain/types";
import { weeklySummary } from "@/domain/weekly-summary";
import { mealsDayOf } from "@/store/logs";
import type { Training } from "@/store/useTraining";

const QUESTIONS = [
  ["worked", "O que funcionou nesta semana?"],
  ["off", "O que pareceu errado?"],
  ["adjust", "O que devemos ajustar?"],
] as const;

export function CheckinSheet({
  t,
  week,
  onDone,
}: {
  t: Training;
  week: number;
  onDone: () => void;
}) {
  const { logs, program } = t;
  const saved = logs.checkins[week];
  const [form, setForm] = useState({
    worked: saved?.worked ?? "",
    off: saved?.off ?? "",
    adjust: saved?.adjust ?? "",
  });

  const flags = {
    sleep: {} as Record<string, boolean>,
    protein: {} as Record<string, boolean>,
    soreness: {} as Record<string, number>,
  };
  for (const [d, v] of Object.entries(logs.daily)) {
    if (v.slept_well) flags.sleep[d] = true;
    if (v.protein_hit) flags.protein[d] = true;
    if (v.soreness != null) flags.soreness[d] = v.soreness;
  }
  const meals: Record<string, MealsDay> = {};
  for (const d of new Set([...Object.keys(logs.meals), ...Object.keys(logs.extras)]))
    meals[d] = mealsDayOf(logs, d);

  const todayCode = codeAt(program, t.activeIdx);
  const r = weeklySummary({
    program,
    startDate: t.start,
    sessions: logs.sessions,
    flags,
    meals,
    prs: logs.prs,
    week,
    todayIdx: t.todayIdx,
    todayPending: !!todayCode && todayCode !== "EX" && !t.schedule.trainedToday,
  });

  const rows: [string, string][] = [
    [
      "Treinos principais",
      `${r.mainsDone} de ${r.mainsTotal}${r.todayPending ? " (hoje ainda vem)" : ""}`,
    ],
    ["Extra", r.extraDone ? "feito" : "não feito"],
    ["Ficaram para depois", r.missed.length ? r.missed.map((m) => m.name).join(", ") : "nenhum"],
    ["Sensação", `${r.feels.easy} fácil · ${r.feels.right} na medida · ${r.feels.brutal} brutal`],
    ["Dor muscular média", r.sorenessAvg != null ? `${nf(r.sorenessAvg, 1)}/10` : "sem registro"],
    ["Noites com 7 a 9 h", `${r.sleepNights} de 7`],
    ["Dias com proteína batida", `${r.proteinDays} de 7`],
    ["Treinos com dor", String(r.painSessions)],
    ["Recordes", String(r.prs)],
  ];

  function submit(e: React.FormEvent) {
    e.preventDefault();
    logs.saveCheckin(week, { ...form, summary: r, date: t.today });
    onDone();
  }

  return (
    <form onSubmit={submit} className="grid gap-3.5">
      <p className="text-sm font-bold text-acc-2">Semana {week + 1}</p>
      <dl className="grid gap-2 rounded-2xl border border-line bg-card p-4 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3">
            <dt className="text-mute">{k}</dt>
            <dd className="text-right font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      {QUESTIONS.map(([k, label]) => (
        <label key={k} className="grid gap-1.5 text-sm font-semibold text-ink-2">
          {label}
          <textarea
            value={form[k]}
            maxLength={2000}
            onChange={(e) => setForm({ ...form, [k]: e.target.value })}
            className="min-h-[90px] w-full resize-y rounded-[14px] border border-line-2 bg-card px-3.5 py-3 text-base text-ink outline-none focus:border-acc"
          />
        </label>
      ))}
      <Button type="submit" variant="primary" block>
        {saved ? "Atualizar check-in" : "Salvar check-in"}
      </Button>
    </form>
  );
}

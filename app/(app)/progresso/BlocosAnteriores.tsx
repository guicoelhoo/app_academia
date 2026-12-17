"use client";
// Progresso → Blocos anteriores: o que ficou guardado de cada bloco que terminou. Lido do banco
// quando a seção abre (não fica no aparelho).
import { useState } from "react";
import { Button, Fold } from "@/components/ui/primitives";
import { fmt, nf, parseNumber } from "@/domain/format";
import { exerciseList, setKeys, weekOf } from "@/domain/program/calendar";
import { programSchema, type Program } from "@/domain/program/schema";
import { doneList, sessionVolume } from "@/domain/training";
import type { Sessions } from "@/domain/types";
import { supabaseBrowser } from "@/lib/supabase/client";

type Load = { name: string; first: number; best: number };
type Block = {
  id: string;
  from: string;
  to: string;
  count: number;
  volume: number;
  loads: Load[];
};
type Row = {
  program_id: string;
  day_index: number;
  checked: Record<string, boolean> | null;
  weights: Record<string, string> | null;
  done_on: string;
};

function summarize(id: string, program: Program, sessions: Sessions): Block[] {
  const done = doneList(program, sessions);
  if (!done.length) return [];
  const loads = new Map<string, Load>();
  for (const { i, code, s } of done)
    for (const e of exerciseList(program, code, weekOf(i))) {
      if (!e.main || e.cardio) continue;
      const v = setKeys(e)
        .map((k) => parseNumber(s.weights[k]))
        .filter((x): x is number => !!x);
      if (!v.length) continue;
      const top = Math.max(...v);
      const cur = loads.get(e.id);
      if (cur) cur.best = Math.max(cur.best, top);
      else loads.set(e.id, { name: e.name.split(" (")[0], first: top, best: top });
    }
  return [
    {
      id,
      from: done[0].d,
      to: done[done.length - 1].d,
      count: done.length,
      volume: done.reduce((a, x) => a + sessionVolume(program, sessions, x.i), 0),
      loads: [...loads.values()],
    },
  ];
}

async function loadBlocks(): Promise<Block[]> {
  const db = supabaseBrowser();
  const { data: programs, error } = await db
    .from("programs")
    .select("id, data")
    .eq("is_active", false)
    .order("created_at", { ascending: false })
    .limit(24);
  if (error) throw error;
  const rows = (programs ?? []) as { id: string; data: unknown }[];
  if (!rows.length) return [];
  const { data: sess, error: e2 } = await db
    .from("workout_sessions")
    .select("program_id, day_index, checked, weights, done_on")
    .in(
      "program_id",
      rows.map((p) => p.id),
    )
    .not("done_on", "is", null)
    .is("deleted_at", null);
  if (e2) throw e2;
  return rows.flatMap((p) => {
    const program = programSchema.safeParse(p.data);
    if (!program.success) return [];
    const sessions: Sessions = Object.fromEntries(
      ((sess ?? []) as Row[])
        .filter((r) => r.program_id === p.id)
        .map((r) => [
          r.day_index,
          { checked: r.checked ?? {}, weights: r.weights ?? {}, doneOn: r.done_on },
        ]),
    );
    return summarize(p.id, program.data, sessions);
  });
}

export function BlocosAnteriores() {
  const [state, setState] = useState<"idle" | "loading" | "error" | Block[]>("idle");
  const load = () => {
    setState("loading");
    loadBlocks().then(setState, () => setState("error"));
  };
  return (
    <Fold title="Blocos anteriores" onOpen={() => (state === "idle" ? load() : undefined)}>
      {state === "idle" || state === "loading" ? (
        <div className="h-20 rounded-2xl bg-card-2" aria-busy="true" aria-label="Carregando" />
      ) : state === "error" ? (
        <>
          <p className="text-mute">Não deu para carregar. Confira a conexão.</p>
          <Button size="sm" className="justify-self-start" onClick={load}>
            Tentar de novo
          </Button>
        </>
      ) : state.length ? (
        state.map((b) => (
          <article key={b.id} className="grid gap-2 border-t border-line pt-3.5 first:border-t-0">
            <div className="flex items-baseline justify-between gap-3">
              <b>
                {fmt(b.from)} a {fmt(b.to)}
              </b>
              <small className="text-sm text-mute tabular-nums">
                {b.count} {b.count === 1 ? "treino" : "treinos"}
                {b.volume ? ` · ${nf(b.volume / 1000, 1)} t` : ""}
              </small>
            </div>
            <dl className="grid gap-1 text-sm">
              {b.loads.map((l) => (
                <div key={l.name} className="flex justify-between gap-3">
                  <dt className="text-mute">{l.name}</dt>
                  <dd className="font-semibold whitespace-nowrap tabular-nums">
                    {l.best > l.first ? `${nf(l.first, 1)} → ${nf(l.best, 1)}` : nf(l.best, 1)} kg
                  </dd>
                </div>
              ))}
            </dl>
          </article>
        ))
      ) : (
        <p className="text-mute">
          Quando você começar o próximo bloco, este fica guardado aqui com as cargas e o volume.
        </p>
      )}
    </Fold>
  );
}

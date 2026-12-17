"use client";
// Perfil → Configurações → Exportar meus dados. Busca os blocos anteriores no banco (não ficam no
// aparelho), monta a planilha aqui mesmo e entrega em dois passos: preparar e salvar. O segundo
// toque existe porque o iPhone só abre a folha de compartilhar logo depois de um toque.
import { useState } from "react";
import { exportSheets } from "@/domain/exportData";
import { programSchema } from "@/domain/program/schema";
import type { MealsDay, Sessions } from "@/domain/types";
import { shareFile } from "@/lib/shareFile";
import { supabaseBrowser } from "@/lib/supabase/client";
import { toXlsx } from "@/lib/xlsx";
import { mealsDayOf } from "@/store/logs";
import type { Training } from "@/store/useTraining";
import { toast } from "./Toast";
import { Icon } from "./ui/Icon";
import { Button } from "./ui/primitives";

type Row = {
  program_id: string;
  day_index: number;
  checked: Record<string, boolean> | null;
  weights: Record<string, string> | null;
  feel: "easy" | "right" | "brutal" | null;
  notes: string | null;
  pain: boolean;
  done_on: string;
  started_at: string | null;
  finished_at: string | null;
};
const ms = (v: string | null) => (v ? Date.parse(v) : null);

/** Blocos que já terminaram, do mais antigo para o mais novo. */
async function pastBlocks() {
  const db = supabaseBrowser();
  const { data: programs, error } = await db
    .from("programs")
    .select("id, data")
    .eq("is_active", false)
    .order("created_at");
  if (error) throw error;
  const out = [];
  // Um bloco por vez: são poucos, e assim nenhum passa do limite de linhas por consulta.
  for (const p of (programs ?? []) as { id: string; data: unknown }[]) {
    const program = programSchema.safeParse(p.data);
    if (!program.success) continue;
    const [rows, state] = await Promise.all([
      db
        .from("workout_sessions")
        .select(
          "program_id, day_index, checked, weights, feel, notes, pain, done_on, started_at, finished_at",
        )
        .eq("program_id", p.id)
        .not("done_on", "is", null)
        .is("deleted_at", null),
      db.from("program_state").select("start_date").eq("program_id", p.id).maybeSingle(),
    ]);
    if (rows.error || state.error) throw rows.error ?? state.error;
    const sessions: Sessions = Object.fromEntries(
      ((rows.data ?? []) as Row[]).map((r) => [
        r.day_index,
        {
          checked: r.checked ?? {},
          weights: r.weights ?? {},
          feel: r.feel,
          notes: r.notes,
          pain: r.pain,
          doneOn: r.done_on,
          startedAt: ms(r.started_at),
          finishedAt: ms(r.finished_at),
        },
      ]),
    );
    out.push({
      program: program.data,
      start: (state.data?.start_date as string | undefined) ?? program.data.startDate,
      sessions,
    });
  }
  return out;
}

export function ExportData({ t }: { t: Training }) {
  const { program, logs, start, today } = t;
  const [state, setState] = useState<"idle" | "busy" | "error" | Blob>("idle");
  const name = `brasa-${today}.xlsx`;

  async function prepare() {
    setState("busy");
    try {
      const meals: Record<string, MealsDay> = {};
      for (const d of new Set([...Object.keys(logs.meals), ...Object.keys(logs.extras)]))
        meals[d] = mealsDayOf(logs, d);
      setState(
        toXlsx(
          exportSheets({
            blocks: [...(await pastBlocks()), { program, start, sessions: logs.sessions }],
            program,
            weights: logs.weights,
            scans: Object.values(logs.scans),
            prs: logs.prs,
            meals,
            daily: logs.daily,
            checkins: Object.entries(logs.checkins).map(([week, c]) => ({
              ...c,
              week: Number(week),
            })),
            wins: logs.wins,
          }),
        ),
      );
    } catch {
      setState("error");
    }
  }

  return (
    <div className="grid gap-2 border-b border-line pb-4">
      <b className="font-bold">Exportar meus dados</b>
      <p className="text-[13px] text-mute">
        Uma planilha com treinos, cargas, peso, medidas, recordes e diário, incluindo os blocos
        anteriores. Abre no Excel, no Numbers e no Google Planilhas.
      </p>
      {state instanceof Blob ? (
        <Button
          variant="primary"
          block
          onClick={async () => {
            if ((await shareFile(state, name)) === "saved") toast("Planilha salva.");
          }}
        >
          <Icon name="share" size={20} /> Salvar planilha
        </Button>
      ) : (
        <Button block onClick={prepare} disabled={state === "busy"}>
          {state === "busy" ? "Preparando…" : "Preparar planilha"}
        </Button>
      )}
      <p role="status" className="text-[13px] text-mute empty:hidden">
        {state === "error"
          ? "Não deu para buscar os blocos anteriores. Confira a internet e tente de novo."
          : state instanceof Blob
            ? "Pronta. Ela tem dados de saúde: guarde num lugar só seu."
            : ""}
      </p>
    </div>
  );
}

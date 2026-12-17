"use client";
// Folha "Finalizar treino": como foi, dor, notas e os avisos neutros. Porte de finishSheet().
import { Button, CheckRow, cx } from "@/components/ui/primitives";
import { finishAlerts, finishDecision } from "@/domain/alerts";
import { progressOf } from "@/domain/training";
import type { Feel } from "@/domain/types";
import type { Training } from "@/store/useTraining";

const FEELS: [Feel, string][] = [
  ["easy", "Fácil"],
  ["right", "Na medida"],
  ["brutal", "Brutal"],
];

export function FinishSheet({ t, i, onDone }: { t: Training; i: number; onDone: () => void }) {
  const { logs, program, today } = t;
  const s = logs.sessions[i] ?? { checked: {}, weights: {} };
  const left = progressOf(program, logs.sessions, i).setsLeft;
  const alerts = finishAlerts(program, logs.sessions, i);

  function complete() {
    if (finishDecision(s, left.length) === "ask-reason") {
      logs.updateSession(i, { skipAck: true });
      return;
    }
    const now = Date.now();
    logs.updateSession(i, { doneOn: today, finishedAt: now, startedAt: s.startedAt ?? now });
    // A troca/recuperação do dia continua marcada: o Início mostra o treino feito hoje como concluído.
    onDone();
  }

  return (
    <div className="grid gap-3.5">
      <p className="text-mute">
        {left.length ? `${left.length} séries ainda sem marcar.` : "Todas as séries marcadas."} Como
        foi?
      </p>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Como foi">
        {FEELS.map(([v, label]) => (
          <button
            key={v}
            aria-pressed={s.feel === v}
            onClick={() => logs.updateSession(i, { feel: v })}
            className={cx(
              "press min-h-[52px] rounded-xl border font-extrabold",
              s.feel === v ? "border-acc bg-acc text-on-acc" : "border-transparent bg-card-2",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <CheckRow
        checked={!!s.pain}
        onToggle={() => logs.updateSession(i, { pain: !s.pain })}
        label="Senti dor"
        sub="Dor em articulação ou pontada, não o cansaço normal"
      />
      <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
        Notas
        <textarea
          value={s.notes ?? ""}
          maxLength={2000}
          onChange={(e) => logs.updateSession(i, { notes: e.target.value })}
          placeholder="Carga que travou, aparelho ocupado, como dormiu…"
          className="min-h-[90px] w-full resize-y rounded-xl border border-transparent bg-card-2 px-3.5 py-3 text-base text-ink outline-none focus:border-acc"
        />
      </label>
      {alerts.map((a, n) => (
        <p key={n} className="border-l-[3px] border-acc py-0.5 pl-3 text-sm text-ink-2">
          {a.text}
        </p>
      ))}
      <Button variant="primary" size="lg" block onClick={complete}>
        {s.skipAck ? "Concluir mesmo assim" : "Concluir treino"}
      </Button>
    </div>
  );
}

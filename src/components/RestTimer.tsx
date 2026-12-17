"use client";
// Cronômetro de descanso. Conta a partir do horário de término (não de um contador), então
// continua certo depois de bloquear a tela ou trocar de app. No fim toca um som (o
// iPhone não deixa app web vibrar) e vibra onde dá.
import { useEffect, useRef, useState } from "react";
import { beep } from "@/lib/beep";
import { getWorkoutPrefs } from "@/lib/workoutPrefs";
import { cx } from "./ui/primitives";

export type Rest = { endsAt: number; label: string } | null;

export function RestTimer({
  rest,
  onAdd15,
  onDismiss,
}: {
  rest: Rest;
  onAdd15: () => void;
  onDismiss: () => void;
}) {
  // 0 até montar: a hora só é lida no navegador, nunca na pré-renderização.
  const [now, setNow] = useState(0);
  const vibrated = useRef<number | null>(null);

  useEffect(() => {
    if (!rest) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 250);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [rest]);

  const started = now > 0;
  const left = rest && started ? Math.ceil((rest.endsAt - now) / 1000) : 0;
  const done = !!rest && started && left <= 0;

  useEffect(() => {
    if (!done || !rest || vibrated.current === rest.endsAt) return;
    vibrated.current = rest.endsAt;
    // Voltou ao app bem depois do fim: só o aviso na tela, sem som atrasado.
    if (getWorkoutPrefs().sound && Date.now() - rest.endsAt < 3000) beep();
    try {
      navigator.vibrate?.([180, 80, 180]);
    } catch {}
    const t = setTimeout(onDismiss, 4000);
    return () => clearTimeout(t);
  }, [done, rest, onDismiss]);

  const mm = Math.floor(Math.max(0, left) / 60),
    ss = String(Math.max(0, left) % 60).padStart(2, "0");

  return (
    <div
      role="timer"
      aria-live="polite"
      aria-hidden={!rest}
      className={cx(
        "fixed bottom-[calc(96px+var(--safe-b))] left-1/2 z-[45] grid w-[min(488px,calc(100%-32px))] grid-cols-[1fr_auto_auto] items-center gap-2 rounded-[20px] border py-2.5 pr-2.5 pl-4 shadow-[var(--shadow-float)] transition-transform duration-300",
        rest
          ? "-translate-x-1/2 translate-y-0"
          : "pointer-events-none -translate-x-1/2 translate-y-[160px]",
        done ? "border-acc bg-acc" : "border-line-2 bg-raised",
      )}
    >
      {rest ? (
        done ? (
          <>
            <div>
              <b className="text-[26px] font-black tracking-tight">Próxima série</b>
              <small className="block text-xs font-semibold text-white">Descanso acabou</small>
            </div>
            <span />
            <button
              onClick={onDismiss}
              className="press h-11 rounded-xl bg-tint/10 px-3 text-sm font-bold"
            >
              OK
            </button>
          </>
        ) : (
          <>
            <div className="min-w-0">
              <b className="text-[26px] font-black tracking-tight">
                {mm}:{ss}
              </b>
              <small className="block truncate text-xs font-semibold text-mute">
                Descanso · {rest.label}
              </small>
            </div>
            <button
              onClick={onAdd15}
              className="press h-11 rounded-xl bg-tint/10 px-3 text-sm font-bold"
            >
              +15 s
            </button>
            <button
              onClick={onDismiss}
              className="press h-11 rounded-xl bg-tint/10 px-3 text-sm font-bold"
            >
              Pular
            </button>
          </>
        )
      ) : null}
    </div>
  );
}

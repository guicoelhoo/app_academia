"use client";
// Início → primeiros passos, um por vez no lembrete: instalar, ligar o aviso e chamar um amigo. Só
// para conta nova (src/domain/firstSteps.ts).
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { useInstall } from "@/components/InstallGuide";
import { ReminderSettings } from "@/components/ReminderSettings";
import {
  firstSteps,
  nextStep,
  showsFirstSteps,
  skipKey,
  STEP_KEYS,
  type StepId,
  type StepState,
} from "@/domain/firstSteps";
import { pushSupport, reminderConfigured, reminderOn } from "@/lib/pushClient";
import { supabaseBrowser } from "@/lib/supabase/client";
import { readSeen, writeSeen, type Seen } from "@/offline/device";
import type { Training } from "@/store/useTraining";

export type FirstStep = {
  title: string;
  sub: string;
  href?: string;
  onClick?: () => void;
  /** Não lembrar mais deste passo. */
  skip: () => void;
};

/** `sheets` são as folhas que os passos abrem: quem chama desenha. */
export function useFirstStep(t: Training): { step: FirstStep | null; sheets: ReactNode } {
  const { logs, program, profile } = t;
  const shows = showsFirstSteps(program, logs.prep, t.start, t.today);
  // O último resultado conhecido: a lista já abre certa, e continua certa sem internet.
  const [seen, setSeen] = useState<Seen>(() => readSeen(profile.id));
  const [reminder, setReminder] = useState(false);
  const { way, start, sheet } = useInstall(() => logs.setPrep(STEP_KEYS.installed, true));

  const check = useCallback(async () => {
    const [friends, on] = await Promise.all([
      supabaseBrowser().rpc("my_friends"),
      reminderOn().catch(() => null),
    ]);
    setSeen((old) => {
      const next: Seen = {
        ...readSeen(profile.id),
        // Pedido recebido e não respondido ainda não conta.
        friend: friends.error
          ? old.friend
          : (friends.data ?? []).some((f: { kind: string }) => f.kind !== "incoming"),
        reminder: on ?? old.reminder,
      };
      writeSeen(profile.id, next);
      return next;
    });
  }, [profile.id]);

  useEffect(() => {
    // Roda ao abrir e ao voltar para o Início (as outras abas ficam montadas, mas escondidas).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- busca assíncrona, não derivação
    if (shows) void check();
  }, [check, shows]);

  // Abriu pelo ícone: fica salvo na conta, para o Safari e o computador também saberem.
  const saveInstalled = shows && way === "done" && !logs.prep[STEP_KEYS.installed];
  const { setPrep } = logs;
  useEffect(() => {
    if (saveInstalled) setPrep(STEP_KEYS.installed, true);
  }, [saveInstalled, setPrep]);

  const support = pushSupport();
  // No iPhone o lembrete só existe depois de instalar: até lá, o passo é instalar.
  const reminderState: StepState = seen.reminder
    ? "done"
    : reminderConfigured() && support !== "unsupported" && support !== "install"
      ? "ask"
      : "none";
  const steps = firstSteps({
    program,
    sessions: logs.sessions,
    prep: logs.prep,
    install: way === "done" || way === "none" ? way : "ask",
    reminder: reminderState,
    friend: seen.friend,
  });

  const id = shows ? nextStep(steps, logs.prep) : null;
  const info: Record<Exclude<StepId, "treino">, Omit<FirstStep, "skip">> = {
    instalar: {
      title: "Ponha o Brasa na tela inicial",
      sub: "Abre em tela cheia, como um app.",
      onClick: start,
    },
    lembrete: {
      title: "Ligue o lembrete de treino",
      sub: "Um aviso no horário que você escolher.",
      onClick: () => setReminder(true),
    },
    amigo: {
      title: "Chame um amigo",
      sub: "Mande um convite por link.",
      href: "/amigos?aba=amigos",
    },
  };
  const step =
    id && id !== "treino" ? { ...info[id], skip: () => logs.setPrep(skipKey(id), true) } : null;

  const sheets = (
    <>
      {sheet}
      <BottomSheet
        open={reminder}
        onClose={() => {
          setReminder(false);
          void check();
        }}
        title="Lembrete de treino"
      >
        {reminder ? <ReminderSettings program={program} bare /> : null}
      </BottomSheet>
    </>
  );
  return { step, sheets };
}

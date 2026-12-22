"use client";
// Início → Primeiros passos: treinar, instalar, ligar o lembrete e chamar um amigo. Só para conta
// nova (src/domain/firstSteps.ts). Some quando tudo foi feito, ao esconder ou depois do prazo.
import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { useInstall } from "@/components/InstallGuide";
import { ReminderSettings } from "@/components/ReminderSettings";
import { Icon } from "@/components/ui/Icon";
import { SectionTitle, cx } from "@/components/ui/primitives";
import { firstSteps, STEP_KEYS, type StepId, type StepState } from "@/domain/firstSteps";
import { pushSupport, reminderConfigured, reminderOn } from "@/lib/pushClient";
import { supabaseBrowser } from "@/lib/supabase/client";
import { readSeen, writeSeen, type Seen } from "@/offline/device";
import type { Training } from "@/store/useTraining";

export function FirstSteps({ t, ctaLabel }: { t: Training; ctaLabel: string }) {
  const { logs, program, profile } = t;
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
    void check();
  }, [check]);

  // Abriu pelo ícone: fica salvo na conta, para o Safari e o computador também saberem.
  const saveInstalled = way === "done" && !logs.prep[STEP_KEYS.installed];
  const { setPrep } = logs;
  useEffect(() => {
    if (saveInstalled) setPrep(STEP_KEYS.installed, true);
  }, [saveInstalled, setPrep]);

  const support = pushSupport();
  const reminderState: StepState = seen.reminder
    ? "done"
    : reminderConfigured() && support !== "unsupported"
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

  const text: Record<StepId, { title: string; sub: string }> = {
    treino: { title: "Fazer o primeiro treino", sub: `Toque em ${ctaLabel}, aqui em cima` },
    instalar: { title: "Pôr o Brasa na tela inicial", sub: "Abre em tela cheia, como um app" },
    lembrete: {
      title: "Ligar o lembrete de treino",
      sub:
        support === "install"
          ? "No iPhone, só depois de pôr na tela inicial"
          : "Um aviso no horário que você escolher",
    },
    amigo: {
      title: "Adicionar um amigo",
      sub: `Peça o @ dele ou passe o seu: @${profile.username}`,
    },
  };

  return (
    <>
      {steps.length ? (
        <section className="grid gap-2" aria-label="Primeiros passos">
          <SectionTitle
            title="Primeiros passos"
            aside={`${steps.filter((s) => s.done).length} de ${steps.length}`}
          />
          <ul className="grid">
            {steps.map(({ id, done }) => (
              <li key={id} className="section border-t border-line">
                <Row
                  done={done}
                  {...text[id]}
                  href={id === "amigo" ? "/amigos?aba=amigos" : undefined}
                  onClick={
                    id === "instalar" || (id === "lembrete" && support === "install")
                      ? start
                      : id === "lembrete"
                        ? () => setReminder(true)
                        : undefined
                  }
                />
              </li>
            ))}
          </ul>
          <button
            onClick={() => logs.setPrep(STEP_KEYS.hidden, true)}
            className="press min-h-11 justify-self-start text-sm text-mute"
          >
            Esconder esta lista
          </button>
        </section>
      ) : null}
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
}

function Row({
  done,
  title,
  sub,
  href,
  onClick,
}: {
  done: boolean;
  title: string;
  sub: string;
  href?: string;
  onClick?: () => void;
}) {
  const action = !done && (href || onClick);
  const cls = cx(
    "grid min-h-14 w-full grid-cols-[28px_1fr_16px] items-center gap-3 py-2.5 text-left",
    action && "press",
  );
  const body: ReactNode = (
    <>
      <span
        className={cx(
          "grid size-7 place-items-center rounded-full border-[1.5px]",
          done ? "border-acc bg-acc" : "border-dim",
        )}
      >
        {done ? <Icon name="check" size={16} strokeWidth={3} className="text-on-acc" /> : null}
      </span>
      <span className="grid min-w-0 leading-snug">
        <span className={done ? "text-mute" : "font-semibold"}>
          {title}
          {done ? <span className="sr-only">, feito</span> : null}
        </span>
        {done ? null : <small className="text-sm break-words text-mute">{sub}</small>}
      </span>
      {action ? <Icon name="right" size={16} className="text-mute" /> : null}
    </>
  );
  if (action && href)
    return (
      <Link href={href} className={cls}>
        {body}
      </Link>
    );
  if (action)
    return (
      <button type="button" onClick={onClick} className={cls}>
        {body}
      </button>
    );
  return <div className={cls}>{body}</div>;
}

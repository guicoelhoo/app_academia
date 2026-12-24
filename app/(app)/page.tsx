"use client";
// Início: só o treino do dia. Uma ação principal, a semana e um único lembrete por vez (a regra de
// qual está em src/domain/homeReminder.ts). O resto mora na própria aba.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { ExerciseThumb } from "@/components/ExerciseArt";
import { MusclePair } from "@/components/MuscleFigure";
import { ProfileLink } from "@/components/ProfileLink";
import { WeightForm } from "@/components/QuickActions";
import { BlockRecapView } from "@/components/Recap";
import { SwapList } from "@/components/SwapList";
import { Icon } from "@/components/ui/Icon";
import { Button, Scoreboard, SectionTitle, cx } from "@/components/ui/primitives";
import { daysSinceLast } from "@/domain/bodyScan";
import { addDays, diffDays, parseISO, programDow } from "@/domain/dates";
import { isFirstWorkout } from "@/domain/firstWorkout";
import { DOW_P, fmt, fmtLong, nf } from "@/domain/format";
import { homeReminder, type HomeState } from "@/domain/homeReminder";
import { BLOCK_DAYS, codeAt, exerciseList, groupsOf, weekOf } from "@/domain/program/calendar";
import { PREP } from "@/domain/program/prep";
import { workoutRecap } from "@/domain/recap";
import { swapOptions, weekCount } from "@/domain/schedule";
import { substituteOf } from "@/domain/substitutes";
import { startDay } from "@/domain/timing";
import { doneList, progressOf } from "@/domain/training";
import { readSeen } from "@/offline/device";
import { useTraining, type Training } from "@/store/useTraining";
import { CheckinSheet } from "./CheckinSheet";
import { useFirstStep } from "./useFirstStep";

export default function Inicio() {
  const t = useTraining();
  if (!t) return <InicioSkeleton />;
  return <InicioView t={t} />;
}

function InicioSkeleton() {
  return (
    <div
      className="grid gap-6 pt-[calc(var(--safe-t)+24px)]"
      aria-busy="true"
      aria-label="Carregando"
    >
      <div className="h-6 w-1/2 rounded-md bg-card" />
      <div className="h-64 rounded-xl bg-card" />
      <div className="h-16 rounded-xl bg-card" />
    </div>
  );
}

type Hero = {
  state: HomeState;
  eye: string;
  title: string;
  sub: string;
  /** Treino da figura; null sem figura. */
  slot: number | null;
};

function heroOf(t: Training): Hero {
  const { program, logs, schedule, todayIdx: i, activeIdx: show } = t;
  if (i < 0)
    return {
      state: "before",
      eye: i === -1 ? "Começa amanhã" : `Começa em ${-i} dias`,
      title: program.templates[codeAt(program, 0)!].name,
      sub: `Seu bloco de 4 semanas abre ${DOW_P[programDow(t.start)]}, ${fmt(t.start)}`,
      slot: 0,
    };
  const code = codeAt(program, show);
  if (code) {
    const done = !!logs.sessions[show]?.doneOn;
    return {
      state: done ? "done" : "todo",
      eye: done
        ? "Feito hoje"
        : isFirstWorkout(program, logs.sessions)
          ? "Seu primeiro treino"
          : "Treino de hoje",
      title: program.templates[code].name,
      sub: (done ? doneText(t, show) : null) ?? describe(program, show),
      slot: show,
    };
  }
  const list = doneList(program, logs.sessions);
  if (schedule.finished)
    return {
      state: "over",
      eye: "Bloco concluído",
      title: `${list.length} treinos`,
      sub: "O próximo bloco começa com as cargas que você alcançou neste.",
      slot: null,
    };
  const last = list.at(-1);
  const recent = last && diffDays(last.d, t.today) <= 2;
  return {
    state: "rest",
    eye: "Hoje",
    title: "Descanso",
    sub: `${recent ? `Seu corpo se recupera do ${program.templates[last.code].name}.` : "Hoje não tem treino previsto."}\nSe quiser, caminhe 30 minutos.`,
    slot: null,
  };
}

type Sheet = "checkin" | "swap" | "recap" | "weight";
const SHEET_TITLE: Record<Sheet, string> = {
  checkin: "Check-in de domingo",
  swap: "Fazer outro treino hoje",
  recap: "Retrospectiva do bloco",
  weight: "Peso de hoje",
};

function InicioView({ t }: { t: Training }) {
  const { program, logs, today, todayIdx: i, schedule } = t;
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const close = () => setSheet(null);
  const router = useRouter();
  const { step, sheets } = useFirstStep(t);
  // "Agora não": o próximo passo fica para a próxima vez que o app abrir.
  const [skipped, setSkipped] = useState(false);
  // Já publicou hoje: o botão principal deixa de pedir. Relê ao voltar da aba Amigos.
  const [posted, setPosted] = useState(() => readSeen(t.profile.id).posted === today);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lê o aparelho, não é derivação
    setPosted(readSeen(t.profile.id).posted === today);
  }, [t.profile.id, today]);

  const hero = heroOf(t);
  const { state, slot } = hero;
  const options = swapOptions(program, logs.sessions, schedule, i >= 0);
  // Próximo da fila, fora o de hoje.
  const next = schedule.pending.find((x) => x !== t.activeIdx);
  // O check-in é da semana do calendário. Quem entrou hoje ainda não tem semana para contar.
  const checkinWeek = Math.max(0, Math.min(3, weekOf(i)));
  const isSunday =
    parseISO(today).getDay() === 0 && i >= 0 && i < BLOCK_DAYS && program.joinedDate !== today;
  const lastWeight = Object.keys(logs.weights).sort().at(-1) ?? program.athlete.startWeightDate;

  const reminder = homeReminder({
    state,
    first: isFirstWorkout(program, logs.sessions),
    blockOver: schedule.finished,
    open: t.leftOpen[0] ?? null,
    checkin: isSunday && !logs.checkins[checkinWeek],
    prep: PREP.some((_, n) => !logs.prep[n]),
    step: !!step && !skipped,
    weightDays: diffDays(lastWeight, today),
    scanDays: daysSinceLast(Object.values(logs.scans), today),
    next: state !== "before" && next != null,
  });

  const groups = slot != null ? groupsOf(program, codeAt(program, slot)!).slice(0, 3) : [];
  const primary =
    "press inline-flex min-h-14 items-center justify-center rounded-xl bg-acc px-5 text-lg font-bold text-on-acc";
  const quiet =
    "press inline-flex min-h-11 items-center justify-center px-3 text-center text-ink-2";

  let actions: ReactNode;
  if (state === "before")
    actions = (
      <Link href="/treino/0" className={primary}>
        Conhecer o primeiro treino
      </Link>
    );
  else if (state === "todo")
    actions = (
      <Link href={`/treino/${slot}`} className={primary}>
        {progressOf(program, logs.sessions, slot!).done && !t.leftOpen.includes(slot!)
          ? "Continuar treino"
          : "Começar treino"}
      </Link>
    );
  else if (state === "done")
    actions = (
      <>
        {posted ? null : (
          <Link href="/amigos?publicar=1" className={primary}>
            Publicar foto para os amigos
          </Link>
        )}
        <Link
          href={`/treino/${slot}`}
          className={posted ? cx(quiet, "min-h-14 rounded-xl bg-card-2 font-bold text-ink") : quiet}
        >
          Ver resumo do treino
        </Link>
      </>
    );
  else if (state === "over")
    actions = (
      <Link href="/proximo-bloco" className={primary}>
        Começar próximo bloco
      </Link>
    );
  else
    actions =
      next != null && options.includes(next) ? (
        <Button
          size="lg"
          onClick={() => {
            logs.setMakeup({ date: today, idx: next });
            router.push(`/treino/${next}`);
          }}
        >
          Treinar hoje mesmo assim
        </Button>
      ) : null;

  const nextName = next != null ? program.templates[codeAt(program, next)!].name : "";
  let note: ReactNode = null;
  switch (reminder?.kind) {
    case "nextBlock":
      note = (
        <Reminder
          title="Você terminou o bloco"
          sub="O próximo começa com as cargas que você alcançou."
          href="/proximo-bloco"
        />
      );
      break;
    case "open": {
      const x = reminder.slot;
      const p = progressOf(program, logs.sessions, x);
      note = (
        <Reminder
          title={`${program.templates[codeAt(program, x)!].name} ficou sem concluir`}
          sub={`Você fez ${p.setsDone} de ${p.setsTotal} séries em ${fmt(startDay(logs.sessions[x])!)}. Toque para resolver.`}
          href={`/treino/${x}`}
        />
      );
      break;
    }
    case "prep":
      note = (
        <Reminder
          title="Antes de começar"
          sub="Pese em jejum, tire fotos e conheça o primeiro treino."
          href="/treinos"
        />
      );
      break;
    case "guide":
      note = (
        <Reminder
          title="O app guia você"
          sub="Mostra o movimento, ajuda a achar a carga e conta o descanso."
        />
      );
      break;
    case "checkin":
      note = (
        <Reminder
          title="Domingo é dia de check-in"
          sub="Três perguntas e a sua semana em números."
          onClick={() => setSheet("checkin")}
        />
      );
      break;
    case "step":
      note = step ? (
        <Reminder
          {...step}
          onSkip={() => {
            setSkipped(true);
            step.skip();
          }}
        />
      ) : null;
      break;
    case "weight":
      note = (
        <Reminder
          title={`Faz ${reminder.days} dias que você não se pesa`}
          sub="Registrar leva 5 segundos."
          onClick={() => setSheet("weight")}
        />
      );
      break;
    case "scan":
      note = (
        <Reminder
          title={`Faz ${reminder.days} dias da última bioimpedância`}
          sub="Meça de novo para comparar."
          href="/corpo"
        />
      );
      break;
    case "next":
      note = (
        <Reminder
          title={`${cap(dayName(t, next!))}: ${nextName}`}
          sub={describe(program, next!).replace("\n", ", ")}
          href={`/treino/${next}`}
        />
      );
  }

  return (
    <div className="grid gap-7">
      <header className="flex items-center justify-between gap-4 pt-[calc(var(--safe-t)+12px)]">
        <p className="text-mute">
          {cap(DOW_P[programDow(today)])}, {fmtLong(today)}
        </p>
        <ProfileLink />
      </header>

      <section className="grid gap-5">
        <div className="flex items-end justify-between gap-3">
          <div className="grid min-w-0 gap-1.5">
            <p className="text-mute">{hero.eye}</p>
            <Scoreboard as="h1">{hero.title}</Scoreboard>
            <p className="whitespace-pre-line text-ink-2">{hero.sub}</p>
          </div>
          {groups.length ? (
            <MusclePair
              groups={groups}
              className="h-[148px] flex-none max-[369px]:h-[116px] max-[339px]:hidden"
            />
          ) : null}
        </div>
        {slot != null && (state === "todo" || state === "before") ? (
          <Thumbs t={t} slot={slot} />
        ) : null}
        <div className="grid gap-1">
          {actions}
          {state === "todo" && options.length ? (
            <button onClick={() => setSheet("swap")} className={quiet}>
              Fazer outro treino
            </button>
          ) : null}
          {schedule.finished ? (
            <button onClick={() => setSheet("recap")} className={quiet}>
              Ver retrospectiva do bloco
            </button>
          ) : null}
        </div>
      </section>

      {i >= 0 && state !== "over" ? <WeekBars t={t} /> : null}

      {note}

      {sheets}
      <BottomSheet open={!!sheet} onClose={close} title={sheet ? SHEET_TITLE[sheet] : ""}>
        {sheet === "recap" ? (
          <BlockRecapView program={program} sessions={logs.sessions} />
        ) : sheet === "swap" ? (
          <SwapList t={t} onPick={close} />
        ) : sheet === "checkin" ? (
          <CheckinSheet t={t} week={checkinWeek} onDone={close} />
        ) : sheet === "weight" ? (
          <WeightForm t={t} onDone={close} />
        ) : null}
      </BottomSheet>
    </div>
  );
}

/** O único lembrete da tela. Com destino, é botão ou link; com `onSkip`, dá para dispensar. */
function Reminder({
  title,
  sub,
  href,
  onClick,
  onSkip,
}: {
  title: string;
  sub: string;
  href?: string;
  onClick?: () => void;
  onSkip?: () => void;
}) {
  const cls = "flex min-h-[72px] min-w-0 flex-1 items-center gap-3 p-4 text-left";
  const body = (
    <>
      <span className="grid min-w-0 flex-1 gap-0.5 leading-snug">
        <b className="font-bold">{title}</b>
        <span className="text-sm text-mute">{sub}</span>
      </span>
      {(href || onClick) && !onSkip ? (
        <Icon name="right" size={18} className="flex-none text-mute" />
      ) : null}
    </>
  );
  return (
    <section aria-label="Lembrete" className="flex items-center rounded-xl bg-card-2">
      {href ? (
        <Link href={href} className={cx(cls, "press")}>
          {body}
        </Link>
      ) : onClick ? (
        <button onClick={onClick} className={cx(cls, "press")}>
          {body}
        </button>
      ) : (
        <div className={cls}>{body}</div>
      )}
      {onSkip ? (
        <button
          onClick={onSkip}
          aria-label="Não lembrar mais disso"
          className="press mr-1 grid size-11 flex-none place-items-center text-mute"
        >
          <Icon name="close" size={18} />
        </button>
      ) : null}
    </section>
  );
}

/** Os quatro primeiros exercícios, já com as trocas do dia. */
function Thumbs({ t, slot }: { t: Training; slot: number }) {
  const s = t.logs.sessions[slot];
  const exs = exerciseList(t.program, codeAt(t.program, slot)!, weekOf(slot))
    .slice(0, 4)
    .map((e) => ({ id: e.id, g: e.g, name: (substituteOf(s, e.id) ?? e).name }));
  return (
    <Link
      href={`/treino/${slot}`}
      aria-label={`Ver exercícios: ${exs.map((e) => e.name.split(" (")[0]).join(", ")}`}
      className="press grid grid-cols-4 gap-2"
    >
      {exs.map((e) => (
        <ExerciseThumb key={e.id} name={e.name} group={e.g} size="fill" />
      ))}
    </Link>
  );
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** "Quadríceps e posterior" + "7 exercícios, 75 min". */
function describe(program: Training["program"], slot: number) {
  const code = codeAt(program, slot)!;
  const tpl = program.templates[code];
  const g = groupsOf(program, code).slice(0, 2);
  const names = g.map((x, n) => (n ? x.toLowerCase() : x)).join(" e ");
  return `${names}\n${tpl.main.length + tpl.acc.length} exercícios, ${tpl.minutes[weekOf(slot)]} min`;
}

/** "52 min, 4.820 kg levantados" + o recorde do dia; null sem nada para contar. */
function doneText(t: Training, slot: number): string | null {
  const r = workoutRecap(t.program, t.logs.sessions, t.logs.prs, slot);
  if (!r) return null;
  const line = [
    r.minutes ? `${r.minutes} min` : null,
    r.volume ? `${nf(r.volume)} kg levantados` : null,
  ].filter(Boolean);
  const [pr] = r.records;
  const out = [
    line.join(", "),
    pr
      ? r.records.length > 1
        ? `${r.records.length} recordes novos`
        : `${pr.name}: novo recorde, ${nf(pr.w, 1)} kg`
      : "",
  ].filter(Boolean);
  return out.length ? out.join("\n") : null;
}

/** "hoje", "amanhã", "sábado" ou, mais longe, "2/01". */
function dayName(t: Training, slot: number) {
  const when = t.dateOf(slot);
  const n = diffDays(t.today, when);
  return n === 0
    ? "hoje"
    : n === 1
      ? "amanhã"
      : n > 0 && n < 7
        ? DOW_P[programDow(when)]
        : fmt(when);
}

/** Segunda a domingo desta semana: laranja é o dia em que a pessoa treinou de verdade. */
function WeekBars({ t }: { t: Training }) {
  const monday = addDays(t.today, -programDow(t.today));
  const days = DOW_P.map((name, n) => {
    const iso = addDays(monday, n);
    const slot = t.schedule.slotOn(iso);
    const done = slot != null && !!t.logs.sessions[slot]?.doneOn;
    const tpl = slot != null ? t.program.templates[codeAt(t.program, slot)!].name : "";
    const label = done
      ? `${tpl}, feito`
      : slot != null
        ? tpl
        : t.schedule.missedOn(iso)
          ? "sem treino"
          : "descanso";
    return { name, iso, done, planned: slot != null, label };
  });
  const { done: n, total } = weekCount(t.program, t.start, monday, t.schedule, t.logs.sessions);
  return (
    <section className="grid gap-4">
      <SectionTitle
        title="Esta semana"
        aside={total ? `${n} de ${total} ${total === 1 ? "treino" : "treinos"}` : "descanso"}
      />
      <div className="grid grid-cols-7 gap-2">
        {days.map(({ name, iso, done, planned, label }) => (
          <span
            key={iso}
            role="img"
            className="grid justify-items-center gap-2"
            aria-label={`${name}: ${label}`}
          >
            <i
              className={cx(
                "h-1.5 w-full rounded-full",
                done
                  ? "bg-acc"
                  : planned
                    ? "shadow-[inset_0_0_0_1.5px_var(--dim)]"
                    : iso === t.today
                      ? "bg-mute"
                      : "bg-card-3",
              )}
            />
            <small className={cx("text-xs", iso === t.today ? "font-bold" : "text-mute")}>
              {name.slice(0, 3)}
            </small>
          </span>
        ))}
      </div>
    </section>
  );
}

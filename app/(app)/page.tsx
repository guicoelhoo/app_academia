"use client";
// Início: tela de apresentação. Pouca interação e uma ação principal. Porte de Inicio() do legado.
import Link from "next/link";
import { useState } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { BlockRecapView } from "@/components/Recap";
import { SwapList } from "@/components/SwapList";
import { FlameIcon, Icon, type IconName } from "@/components/ui/Icon";
import { Button, cx } from "@/components/ui/primitives";
import { addDays, parseISO, programDow } from "@/domain/dates";
import { DOW_P, fmt, fmtLong, nf } from "@/domain/format";
import { BLOCK_DAYS, codeAt, groupsOf, weekOf } from "@/domain/program/calendar";
import { doneList, progressOf } from "@/domain/training";
import { swapOptions } from "@/domain/schedule";
import { useAvatarUrl } from "@/lib/session/avatar";
import { daysSinceLast } from "@/domain/bodyScan";
import { useTraining, type Training } from "@/store/useTraining";
import { CheckinSheet } from "./CheckinSheet";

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
      <div className="h-[104px] w-2/3 rounded-2xl bg-card" />
      <div className="h-96 rounded-poster bg-card" />
      <div className="h-[92px] rounded-card bg-card" />
    </div>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

type Cta = { href: string; icon: IconName; label: string };

function InicioView({ t }: { t: Training }) {
  const { program, logs, today, todayIdx: i, profile } = t;
  const [checkin, setCheckin] = useState(false);
  const [swap, setSwap] = useState(false);
  const [recap, setRecap] = useState(false);
  const canSwap = swapOptions(program, logs.sessions, t.schedule, i >= 0).length > 0;
  const avatar = useAvatarUrl(profile.avatar_path);
  const first = profile.name.split(" ")[0];
  const initials = profile.name
    .split(" ")
    .filter(Boolean)
    .map((x) => x[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const { schedule } = t;
  const inBlock = i >= 0 && !schedule.finished;
  // Semana do treino de hoje; sem treino hoje, a semana em que a pessoa está.
  const wk = t.activeIdx >= 0 ? weekOf(t.activeIdx) : t.week;
  const W = program.weeks[wk];
  // O check-in de domingo é da semana do calendário.
  const checkinWeek = Math.max(0, Math.min(3, weekOf(i)));

  let eye: string, title: string, sub: string, cta: Cta;
  if (i < 0) {
    eye = -i === 1 ? "Começa amanhã" : `Começa em ${-i} dias`;
    title = "Seu bloco de 4 semanas";
    sub = `Primeiro treino: ${program.templates[codeAt(program, 0)!].name}, ${DOW_P[0]} ${fmt(t.start)}`;
    cta = { href: "/treino/0", icon: "play", label: "Conhecer o primeiro treino" };
  } else if (schedule.finished && !schedule.trainedToday) {
    eye = "Bloco concluído";
    title = `${doneList(program, logs.sessions).length} treinos feitos`;
    sub = "O próximo bloco começa com as cargas que você alcançou neste.";
    cta = { href: "/proximo-bloco", icon: "play", label: "Começar próximo bloco" };
  } else {
    const show = t.activeIdx;
    const c = codeAt(program, show);
    const s = logs.sessions[show];
    if (c) {
      const tpl = program.templates[c];
      const pr = progressOf(program, logs.sessions, show);
      eye = s?.doneOn
        ? "Treino de hoje concluído"
        : `Hoje · semana ${wk + 1} · ${W.theme.toLowerCase()}`;
      title = tpl.name;
      sub = `${groupsOf(program, c).slice(0, 3).join(" · ")} · ~${tpl.minutes[weekOf(show)]} min`;
      cta = {
        href: `/treino/${show}`,
        icon: "play",
        label: s?.doneOn ? "Ver resumo do treino" : pr.done ? "Continuar treino" : "Começar treino",
      };
    } else {
      const [late] = schedule.overdue;
      eye = `Hoje · semana ${wk + 1}`;
      title = "Dia de descanso";
      sub =
        late != null
          ? `${program.templates[codeAt(program, late)!].name} é o próximo da fila: ${DOW_P[programDow(t.dateOf(late))]}, ${fmt(t.dateOf(late))}. Se quiser, dá para fazer hoje.`
          : "Caminhada leve e 10 a 15 min de mobilidade.";
      cta = {
        href: "/treinos",
        icon: "moon",
        label: late != null ? "Ver o dia" : "Ver mobilidade de hoje",
      };
    }
  }

  // Próximo treino ainda não feito (fora o de hoje)
  const next = schedule.pending.find((x) => x !== t.activeIdx);

  const isSunday = parseISO(today).getDay() === 0 && i >= 0 && i < BLOCK_DAYS;
  const bws = Object.entries(logs.weights).sort(([a], [b]) => a.localeCompare(b));
  const lastBw = bws.length
    ? { d: bws[bws.length - 1][0], kg: bws[bws.length - 1][1] }
    : { d: program.athlete.startWeightDate, kg: program.athlete.startWeight };

  return (
    <div className="grid gap-6">
      <header className="flex items-center justify-between gap-4 pt-[calc(var(--safe-t)+24px)]">
        <div>
          <p className="font-semibold text-mute">{greeting()},</p>
          <h1 className="mt-1 mb-1.5 text-[56px] leading-[0.9]">{first}</h1>
          <p className="font-semibold text-mute">
            {DOW_P[(parseISO(today).getDay() + 6) % 7]}, {fmtLong(today)}
          </p>
        </div>
        <Link
          href="/perfil"
          aria-label="Abrir perfil"
          className="press grid size-14 place-items-center overflow-hidden rounded-full border border-line-2 bg-card-3 text-[19px] font-black text-ink-2"
        >
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element -- link assinado e temporário
            <img src={avatar} alt="" className="size-full object-cover" />
          ) : (
            initials
          )}
        </Link>
      </header>

      <article className="relative grid min-h-80 content-between gap-6 overflow-hidden rounded-poster border border-line p-6 [background:var(--hero)]">
        <span className="text-sm font-semibold text-acc-2">{eye}</span>
        <div className="grid gap-3">
          <h2 className="text-[clamp(48px,13.5vw,68px)] leading-[0.88]">{title}</h2>
          <p className="font-medium text-ink-2">{sub}</p>
        </div>
        <Link
          href={cta.href}
          className="press relative z-[1] inline-flex min-h-[60px] items-center justify-center gap-2 rounded-[20px] bg-acc text-lg font-bold text-white"
        >
          <Icon name={cta.icon} size={20} />
          {cta.label}
        </Link>
        {schedule.finished ? (
          <button
            onClick={() => setRecap(true)}
            className="press relative z-[1] -mt-3 justify-self-center px-3 py-2 text-[15px] font-semibold text-ink-2"
          >
            Ver retrospectiva do bloco
          </button>
        ) : null}
        {canSwap ? (
          <button
            onClick={() => setSwap(true)}
            className="press relative z-[1] -mt-3 justify-self-center px-3 py-2 text-[15px] font-semibold text-ink-2"
          >
            Fazer outro treino hoje
          </button>
        ) : null}
      </article>

      {inBlock ? <WeekDots t={t} /> : null}

      <section className="grid grid-cols-3 gap-2.5">
        <Tile icon={<FlameIcon size={22} />} value={String(t.streak)} label="de ofensiva" />
        <Tile
          icon={<Icon name="timer" size={22} className="text-mute" />}
          value={i < 0 ? "–" : String(wk + 1)}
          unit="/4"
          label="semana do bloco"
        />
        <Tile
          icon={<Icon name="scale" size={22} className="text-mute" />}
          value={nf(lastBw.kg, 1)}
          label={`kg · ${fmt(lastBw.d)}`}
        />
      </section>

      <ScanReminder t={t} />

      <section className="grid gap-2.5 rounded-card border border-line bg-tint/3 px-5 py-4 text-[15px] text-ink-2">
        {isSunday ? (
          <>
            <p>
              <b className="text-ink">Domingo é dia de check-in.</b> Três perguntas sobre a semana e
              um resumo com os seus números.
            </p>
            <Button size="sm" className="justify-self-start" onClick={() => setCheckin(true)}>
              {logs.checkins[checkinWeek] ? "Ver check-in" : "Fazer check-in"}
            </Button>
          </>
        ) : (
          <p>
            {i < 0
              ? "Antes de começar: pese em jejum, tire fotos de frente, lado e costas e dê uma olhada no primeiro treino."
              : W.note}
          </p>
        )}
        {next != null ? (
          <p className="text-mute">
            Próximo: {program.templates[codeAt(program, next)!].name} ·{" "}
            {DOW_P[programDow(t.dateOf(next))]}, {fmt(t.dateOf(next))}
          </p>
        ) : null}
      </section>

      <BottomSheet open={recap} onClose={() => setRecap(false)} title="Retrospectiva do bloco">
        {recap ? <BlockRecapView program={program} sessions={logs.sessions} /> : null}
      </BottomSheet>
      <BottomSheet open={swap} onClose={() => setSwap(false)} title="Fazer outro treino hoje">
        {swap ? <SwapList t={t} onPick={() => setSwap(false)} /> : null}
      </BottomSheet>
      <BottomSheet open={checkin} onClose={() => setCheckin(false)} title="Check-in de domingo">
        {checkin ? (
          <CheckinSheet t={t} week={checkinWeek} onDone={() => setCheckin(false)} />
        ) : null}
      </BottomSheet>
    </div>
  );
}

/** Segunda a domingo desta semana: marcado é o dia em que a pessoa treinou de verdade. */
function WeekDots({ t }: { t: Training }) {
  const monday = addDays(t.today, -programDow(t.today));
  const days = DOW_P.map((name, n) => {
    const iso = addDays(monday, n);
    const slot = t.schedule.slotOn(iso);
    const done = slot != null && !!t.logs.sessions[slot]?.doneOn;
    const state = done
      ? "done"
      : slot != null
        ? "sched"
        : t.schedule.missedOn(iso)
          ? "miss"
          : "off";
    return { name, iso, slot, state };
  });
  const n = days.filter((d) => d.state === "done").length;
  return (
    <section className="grid gap-3" aria-label="Esta semana">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[26px]">Esta semana</h2>
        <span className="text-sm font-semibold text-mute tabular-nums">
          {n} {n === 1 ? "treino feito" : "treinos feitos"}
        </span>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {days.map(({ name, iso, slot, state }) => {
          const isToday = iso === t.today;
          const tpl = slot != null ? t.program.templates[codeAt(t.program, slot)!].name : "";
          const label = { done: `${tpl}, feito`, sched: tpl, miss: "sem treino", off: "descanso" };
          return (
            <span
              key={iso}
              className="grid justify-items-center gap-1.5"
              aria-label={`${name}: ${label[state as keyof typeof label]}`}
            >
              <small className={cx("text-xs font-semibold", isToday ? "text-ink" : "text-mute")}>
                {name.slice(0, 3)}
              </small>
              <i
                className={cx(
                  "grid size-9 place-items-center rounded-full border-2",
                  state === "done" && "border-acc bg-acc",
                  state === "off" && "border-dashed border-line-2",
                  state === "miss" && "border-acc/40",
                  state === "sched" && "border-card-3",
                  isToday && "shadow-[0_0_0_3px_var(--bg),0_0_0_5px_var(--ink-2)]",
                )}
              >
                {state === "done" ? (
                  <Icon name="check" size={18} strokeWidth={3} className="text-white" />
                ) : null}
              </i>
            </span>
          );
        })}
      </div>
    </section>
  );
}

function Tile({
  icon,
  value,
  unit,
  label,
}: {
  icon: React.ReactNode;
  value: string;
  unit?: string;
  label: string;
}) {
  return (
    <div className="grid justify-items-start gap-1 rounded-card border border-line bg-card p-4">
      {icon}
      <b className="display text-[34px] leading-none">
        {value}
        {unit ? <em className="text-[20px] text-mute not-italic">{unit}</em> : null}
      </b>
      <small className="text-xs font-semibold text-mute">{label}</small>
    </div>
  );
}

/** Lembrete da bioimpedância mensal: sem medição ainda, ou 30 dias desde a última. */
function ScanReminder({ t }: { t: Training }) {
  const days = daysSinceLast(Object.values(t.logs.scans), t.today);
  if (days != null && days < 30) return null;
  return (
    <Link
      href="/corpo"
      className="press grid grid-cols-[1fr_auto] items-center gap-3 rounded-card border border-line bg-card px-5 py-4"
    >
      <span className="grid gap-0.5">
        <b>Bioimpedância do mês</b>
        <small className="text-sm text-mute">
          {days == null ? "Registre a primeira medição da balança" : `A última foi há ${days} dias`}
        </small>
      </span>
      <Icon name="right" size={20} className="text-mute" />
    </Link>
  );
}

"use client";
// Início: tela de apresentação. Pouca interação e uma ação principal. Porte de Inicio() do legado.
import Link from "next/link";
import { useState } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { SwapList } from "@/components/SwapList";
import { FlameIcon, Icon, type IconName } from "@/components/ui/Icon";
import { Button, cx } from "@/components/ui/primitives";
import { parseISO } from "@/domain/dates";
import { DOW_P, fmt, fmtLong, nf } from "@/domain/format";
import { BLOCK_DAYS, codeAt, groupsOf, weekOf } from "@/domain/program/calendar";
import {
  doneList,
  makeupOptions,
  progressOf,
  swapOptions,
  weekMainProgress,
} from "@/domain/training";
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
  const canSwap = swapOptions(program, logs.sessions, i, today, logs.makeup).length > 0;
  const avatar = useAvatarUrl(profile.avatar_path);
  const first = profile.name.split(" ")[0];
  const initials = profile.name
    .split(" ")
    .filter(Boolean)
    .map((x) => x[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const inBlock = i >= 0 && i < BLOCK_DAYS;
  const wk = i < 0 ? 0 : Math.min(3, weekOf(i));
  const W = program.weeks[wk];
  const week = weekMainProgress(program, logs.sessions, wk);

  let eye: string, title: string, sub: string, cta: Cta;
  if (i < 0) {
    eye = -i === 1 ? "Começa amanhã" : `Começa em ${-i} dias`;
    title = "Seu bloco de 4 semanas";
    sub = `Primeiro treino: ${program.templates[codeAt(program, 0)!].name}, ${DOW_P[0]} ${fmt(t.start)}`;
    cta = { href: "/treino/0", icon: "play", label: "Conhecer o primeiro treino" };
  } else if (i >= BLOCK_DAYS) {
    eye = "Bloco concluído";
    title = `${doneList(program, logs.sessions).length} treinos feitos`;
    sub = "Seus números ficam no Progresso para montar o próximo bloco.";
    cta = { href: "/progresso", icon: "chart", label: "Ver meu progresso" };
  } else {
    const show = t.activeIdx;
    const c = codeAt(program, show);
    const s = logs.sessions[show];
    if (c) {
      const tpl = program.templates[c];
      const pr = progressOf(program, logs.sessions, show);
      eye = s?.doneOn
        ? "Treino de hoje concluído"
        : show !== i
          ? `Hoje · recuperando ${fmt(t.dateOf(show))}`
          : `Hoje · semana ${wk + 1} · ${W.theme.toLowerCase()}`;
      title = tpl.name;
      sub = `${groupsOf(program, c).slice(0, 3).join(" · ")} · ~${tpl.minutes[weekOf(show)]} min`;
      cta = {
        href: `/treino/${show}`,
        icon: "play",
        label: s?.doneOn ? "Ver resumo do treino" : pr.done ? "Continuar treino" : "Começar treino",
      };
    } else {
      const missed = makeupOptions(program, logs.sessions, i, today, logs.makeup);
      eye = `Hoje · semana ${wk + 1}`;
      title = "Dia de descanso";
      sub = missed.length
        ? `Ficou faltando ${program.templates[codeAt(program, missed[0])!].name}. Dá para recuperar hoje.`
        : "Caminhada leve e 10 a 15 min de mobilidade.";
      cta = {
        href: "/treinos",
        icon: "moon",
        label: missed.length ? "Ver o dia" : "Ver mobilidade de hoje",
      };
    }
  }

  // Próximo treino ainda não feito (fora o de hoje)
  let next: number | undefined;
  for (let x = Math.max(i, -1) + 1; x < Math.min(BLOCK_DAYS, Math.max(i, -1) + 11); x++)
    if (x >= 0 && codeAt(program, x) && !logs.sessions[x]?.doneOn) {
      next = x;
      break;
    }

  const isSunday = parseISO(today).getDay() === 0 && inBlock;
  const bws = Object.entries(logs.weights).sort(([a], [b]) => a.localeCompare(b));
  const lastBw = bws.length
    ? { d: bws[bws.length - 1][0], kg: bws[bws.length - 1][1] }
    : { d: program.athlete.startWeightDate, kg: program.athlete.startWeight };

  return (
    <div className="grid gap-6">
      <header className="flex items-center justify-between gap-4 pt-[calc(var(--safe-t)+24px)]">
        <div>
          <p className="font-semibold text-mute">{greeting()},</p>
          <h1 className="mt-0.5 mb-1.5 text-[44px] leading-none tracking-[-0.04em]">{first}</h1>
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

      <article className="relative grid min-h-96 content-between gap-6 overflow-hidden rounded-poster border border-line-2 bg-[radial-gradient(120%_75%_at_100%_0%,rgb(255_87_34/0.5),rgb(255_87_34/0.1)_45%,transparent_72%),linear-gradient(165deg,#1E1512,#131315_62%)] p-6 shadow-[0_24px_60px_rgb(0_0_0/0.5)]">
        <span className="text-sm font-bold text-[#FFB199]">{eye}</span>
        <div className="relative z-[1] grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2">
          <h2 className="col-span-2 text-[clamp(42px,12.5vw,60px)] leading-[0.94] tracking-[-0.045em]">
            {title}
          </h2>
          <p className="font-semibold text-ink-2">{sub}</p>
          {inBlock ? <WeekRing done={week.done} total={week.total} /> : null}
        </div>
        <Link
          href={cta.href}
          className="press relative z-[1] inline-flex min-h-[60px] items-center justify-center gap-2 rounded-[20px] bg-acc text-lg font-bold text-white"
        >
          <Icon name={cta.icon} size={20} />
          {cta.label}
        </Link>
        {canSwap ? (
          <button
            onClick={() => setSwap(true)}
            className="press relative z-[1] -mt-3 justify-self-center px-3 py-2 text-[15px] font-semibold text-ink-2"
          >
            Fazer outro treino hoje
          </button>
        ) : null}
      </article>

      {inBlock ? <WeekDots t={t} wk={wk} /> : null}

      <section className="grid grid-cols-3 gap-2.5">
        <Tile icon={<FlameIcon size={22} />} value={String(t.streak)} label="de ofensiva" />
        <Tile
          icon={<Icon name="timer" size={22} className="text-mute" />}
          value={i < 0 ? "–" : String(Math.min(4, wk + 1))}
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

      <section className="grid gap-2.5 rounded-card border border-line bg-white/3 px-5 py-4 text-[15px] text-ink-2">
        {isSunday ? (
          <>
            <p>
              <b className="text-ink">Domingo é dia de check-in.</b> Três perguntas sobre a semana e
              um resumo com os seus números.
            </p>
            <Button size="sm" className="justify-self-start" onClick={() => setCheckin(true)}>
              {logs.checkins[wk] ? "Ver check-in" : "Fazer check-in"}
            </Button>
          </>
        ) : (
          <p>
            {i < 0
              ? "Antes de segunda: pese em jejum, meça as coxas e faça o teste de leg press unilateral."
              : W.note}
          </p>
        )}
        {next != null && next !== t.activeIdx ? (
          <p className="text-mute">
            Próximo: {program.templates[codeAt(program, next)!].name} · {DOW_P[next % 7]},{" "}
            {fmt(t.dateOf(next))}
          </p>
        ) : null}
      </section>

      <BottomSheet open={swap} onClose={() => setSwap(false)} title="Fazer outro treino hoje">
        {swap ? <SwapList t={t} onPick={() => setSwap(false)} /> : null}
      </BottomSheet>
      <BottomSheet open={checkin} onClose={() => setCheckin(false)} title="Check-in de domingo">
        {checkin ? <CheckinSheet t={t} week={wk} onDone={() => setCheckin(false)} /> : null}
      </BottomSheet>
    </div>
  );
}

function WeekRing({ done, total }: { done: number; total: number }) {
  const r = 46,
    C = 2 * Math.PI * r,
    pct = total ? done / total : 0;
  return (
    <div
      className="relative size-28 flex-none"
      role="img"
      aria-label={`${done} de ${total} treinos da semana`}
    >
      <svg viewBox="0 0 110 110" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="55" cy="55" r={r} fill="none" stroke="rgb(255 255 255 / 0.1)" strokeWidth="9" />
        <circle
          cx="55"
          cy="55"
          r={r}
          fill="none"
          stroke="var(--acc)"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - pct)}
        />
      </svg>
      <span className="absolute inset-0 grid place-content-center text-center">
        <b className="text-[26px] leading-none font-black tracking-tight">
          {done}/{total}
        </b>
        <small className="text-[11px] font-semibold text-mute">na semana</small>
      </span>
    </div>
  );
}

function WeekDots({ t, wk }: { t: Training; wk: number }) {
  return (
    <section className="grid grid-cols-7 gap-1 text-center" aria-label={`Semana ${wk + 1}`}>
      {DOW_P.map((d, n) => {
        const x = wk * 7 + n;
        const c = codeAt(t.program, x);
        const done = !!t.logs.sessions[x]?.doneOn;
        const state = done ? "done" : !c ? "off" : x < t.todayIdx && c !== "EX" ? "miss" : "sched";
        const label = `${d}: ${done ? "feito" : !c ? "descanso" : state === "miss" ? "não feito" : t.program.templates[c].name}`;
        return (
          <span key={d} className="grid justify-items-center gap-1.5" aria-label={label}>
            <small
              className={cx("text-xs font-semibold", x === t.todayIdx ? "text-ink" : "text-mute")}
            >
              {d.slice(0, 3)}
            </small>
            <i
              className={cx(
                "grid size-9 place-items-center rounded-full border-2",
                state === "done" && "border-acc bg-acc",
                state === "off" && "border-dashed border-[#2E2E33]",
                state === "miss" && "border-[#5B2A1E]",
                state === "sched" && "border-card-3",
                x === t.todayIdx && "shadow-[0_0_0_3px_var(--bg),0_0_0_5px_var(--ink-2)]",
              )}
            >
              {done ? <Icon name="check" size={18} strokeWidth={3} className="text-white" /> : null}
            </i>
          </span>
        );
      })}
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
      <b className="text-[26px] leading-[1.1] font-black tracking-tight">
        {value}
        {unit ? <em className="text-[15px] text-mute not-italic">{unit}</em> : null}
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

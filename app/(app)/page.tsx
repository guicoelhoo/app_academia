"use client";
// Início: tela de apresentação. Pouca interação e uma ação principal. Porte de Inicio() do legado.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { MusclePair } from "@/components/MuscleFigure";
import { ProfileLink } from "@/components/ProfileLink";
import { BlockRecapView } from "@/components/Recap";
import { SwapList } from "@/components/SwapList";
import { Button, InfoRow, Scoreboard, SectionTitle, cx } from "@/components/ui/primitives";
import { addDays, diffDays, parseISO, programDow } from "@/domain/dates";
import { DOW_P, fmt, fmtLong, nf } from "@/domain/format";
import { BLOCK_DAYS, codeAt, groupsOf, weekOf } from "@/domain/program/calendar";
import { doneList, progressOf } from "@/domain/training";
import { showsFirstSteps } from "@/domain/firstSteps";
import { swapOptions } from "@/domain/schedule";
import { daysSinceLast } from "@/domain/bodyScan";
import { useTraining, type Training } from "@/store/useTraining";
import { CheckinSheet } from "./CheckinSheet";
import { FirstSteps } from "./FirstSteps";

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

type Cta = { href: string; label: string };

function InicioView({ t }: { t: Training }) {
  const { program, logs, today, todayIdx: i } = t;
  const [checkin, setCheckin] = useState(false);
  const [swap, setSwap] = useState(false);
  const [recap, setRecap] = useState(false);
  const router = useRouter();
  const { schedule } = t;
  const inBlock = i >= 0 && !schedule.finished;
  // Semana do treino de hoje; sem treino hoje, a semana em que a pessoa está.
  const wk = t.activeIdx >= 0 ? weekOf(t.activeIdx) : t.week;
  const W = program.weeks[wk];
  // O check-in de domingo é da semana do calendário.
  const checkinWeek = Math.max(0, Math.min(3, weekOf(i)));

  const options = swapOptions(program, logs.sessions, schedule, i >= 0);
  const canDo = (slot: number) => options.includes(slot);

  let eye: string, title: string, sub: string, cta: Cta;
  // Treino mostrado na figura (nenhum: antes do bloco e bloco concluído).
  let hero = -1;
  let rest = false;
  if (i < 0) {
    eye = -i === 1 ? "Começa amanhã" : `Começa em ${-i} dias`;
    hero = 0;
    title = program.templates[codeAt(program, 0)!].name;
    sub = `Seu bloco de 4 semanas abre ${DOW_P[0]}, ${fmt(t.start)}`;
    cta = { href: "/treino/0", label: "Conhecer o primeiro treino" };
  } else if (schedule.finished && !schedule.trainedToday) {
    eye = "Bloco concluído";
    title = `${doneList(program, logs.sessions).length} treinos`;
    sub = "O próximo bloco começa com as cargas que você alcançou neste.";
    cta = { href: "/proximo-bloco", label: "Começar próximo bloco" };
  } else {
    const show = t.activeIdx;
    const c = codeAt(program, show);
    const s = logs.sessions[show];
    if (c) {
      const tpl = program.templates[c];
      const pr = progressOf(program, logs.sessions, show);
      hero = show;
      eye = s?.doneOn ? "Feito hoje" : "Treino de hoje";
      title = tpl.name;
      sub = describe(program, show);
      cta = {
        href: `/treino/${show}`,
        label: s?.doneOn ? "Ver resumo do treino" : pr.done ? "Continuar treino" : "Começar treino",
      };
    } else {
      // Descanso: a estrela é o próximo da fila, que dá para fazer hoje se a pessoa quiser.
      const up = schedule.pending[0];
      rest = true;
      if (up != null) {
        const tpl = program.templates[codeAt(program, up)!];
        hero = up;
        eye = `Próximo treino, ${dayName(t, up)}`;
        title = tpl.name;
        sub = describe(program, up);
        cta = { href: `/treino/${up}`, label: canDo(up) ? "Treinar hoje" : "Ver treino" };
      } else {
        eye = `Semana ${wk + 1}`;
        title = "Descanso";
        sub = "Caminhada leve e 10 a 15 min de mobilidade.";
        cta = { href: "/treinos", label: "Ver mobilidade de hoje" };
      }
    }
  }

  // Primeiros passos: só manda tocar no botão quando ele leva a um treino que dá para fazer agora.
  const trainHint =
    i < 0
      ? `Seu bloco começa ${DOW_P[programDow(t.start)]}, ${fmt(t.start)}`
      : hero >= 0 && (hero === t.activeIdx || canDo(hero))
        ? `Toque em ${cta.label}, aqui em cima`
        : "No seu próximo dia de treino";

  // Próximo treino ainda não feito (fora o de hoje)
  const next = schedule.pending.find((x) => x !== t.activeIdx);

  // Quem entrou hoje ainda não tem semana para contar.
  const isSunday =
    parseISO(today).getDay() === 0 && i >= 0 && i < BLOCK_DAYS && program.joinedDate !== today;
  const bws = Object.entries(logs.weights).sort(([a], [b]) => a.localeCompare(b));
  const lastBw = bws.length
    ? { d: bws[bws.length - 1][0], kg: bws[bws.length - 1][1] }
    : { d: program.athlete.startWeightDate, kg: program.athlete.startWeight };

  const groups = hero >= 0 ? groupsOf(program, codeAt(program, hero)!).slice(0, 3) : [];
  const primary =
    "press inline-flex min-h-14 items-center justify-center rounded-xl bg-acc px-5 text-lg font-bold text-on-acc";
  const quiet = "press min-h-11 px-3 text-sm text-mute";

  return (
    <div className="grid gap-8">
      <header className="flex items-center justify-between gap-4 pt-[calc(var(--safe-t)+12px)]">
        <p className="text-mute">
          {cap(DOW_P[(parseISO(today).getDay() + 6) % 7])}, {fmtLong(today)}
        </p>
        <ProfileLink />
      </header>

      <section className="grid gap-6">
        <div className="flex items-end justify-between gap-3">
          <div className="grid min-w-0 gap-1.5">
            <p className="text-mute">{eye}</p>
            <Scoreboard as="h1">{title}</Scoreboard>
            <p className="whitespace-pre-line text-ink-2">{sub}</p>
          </div>
          {groups.length ? (
            <MusclePair
              groups={groups}
              className="h-[148px] flex-none max-[369px]:h-[116px] max-[339px]:hidden"
            />
          ) : null}
        </div>
        <div className="grid gap-1">
          {rest && hero >= 0 && canDo(hero) ? (
            <button
              className={primary}
              onClick={() => {
                logs.setMakeup({ date: today, idx: hero });
                router.push(cta.href);
              }}
            >
              {cta.label}
            </button>
          ) : (
            <Link href={cta.href} className={primary}>
              {cta.label}
            </Link>
          )}
          {rest ? (
            <Link href="/treinos" className={cx(quiet, "inline-flex items-center justify-center")}>
              Hoje é descanso. Ver o que fazer
            </Link>
          ) : null}
          {schedule.finished ? (
            <button onClick={() => setRecap(true)} className={quiet}>
              Ver retrospectiva do bloco
            </button>
          ) : null}
          {options.some((x) => x !== hero) ? (
            <button onClick={() => setSwap(true)} className={quiet}>
              Fazer outro treino hoje
            </button>
          ) : null}
        </div>
      </section>

      {showsFirstSteps(program, logs.prep, t.start, today) ? (
        <FirstSteps t={t} trainHint={trainHint} />
      ) : null}

      {inBlock ? <WeekBars t={t} /> : null}

      {isSunday ? (
        <section className="grid gap-3 border-t border-line pt-5">
          <p className="text-ink-2">
            <b className="font-bold text-ink">Domingo é dia de check-in.</b> Três perguntas sobre a
            semana e um resumo com os seus números.
          </p>
          <Button className="justify-self-start" onClick={() => setCheckin(true)}>
            {logs.checkins[checkinWeek] ? "Ver check-in" : "Fazer check-in"}
          </Button>
        </section>
      ) : null}

      <section className="grid" aria-label="Resumo">
        {next != null && next !== hero ? (
          <InfoRow
            label="Depois"
            value={`${program.templates[codeAt(program, next)!].name}, ${dayName(t, next)}`}
          />
        ) : null}
        {i >= 0 ? (
          <InfoRow
            label="Bloco"
            value={`semana ${wk + 1} de 4, ${W.theme.toLowerCase()}`}
            href="/treinos"
          />
        ) : null}
        <InfoRow
          label="Ofensiva"
          value={`${t.streak} ${t.streak === 1 ? "treino" : "treinos"}`}
          href="/progresso?aba=historico"
        />
        <InfoRow
          label="Peso"
          value={`${nf(lastBw.kg, 1)} kg em ${fmt(lastBw.d)}`}
          href="/progresso?aba=corpo"
        />
        <ScanReminder t={t} />
      </section>
      <p className="-mt-2 text-sm text-mute">
        {i < 0
          ? "Antes de começar: pese em jejum, tire fotos de frente, lado e costas e dê uma olhada no primeiro treino."
          : W.note}
      </p>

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

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** "Quadríceps e posterior" + "7 exercícios, 75 min". */
function describe(program: Training["program"], slot: number) {
  const code = codeAt(program, slot)!;
  const tpl = program.templates[code];
  const g = groupsOf(program, code).slice(0, 2);
  const names = g.map((x, n) => (n ? x.toLowerCase() : x)).join(" e ");
  return `${names}\n${tpl.main.length + tpl.acc.length} exercícios, ${tpl.minutes[weekOf(slot)]} min`;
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
  const n = days.filter((d) => d.done).length;
  return (
    <section className="grid gap-4">
      <SectionTitle title="Esta semana" aside={`${n} ${n === 1 ? "treino" : "treinos"}`} />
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

/** Lembrete da bioimpedância mensal: sem medição ainda, ou 30 dias desde a última. */
function ScanReminder({ t }: { t: Training }) {
  const days = daysSinceLast(Object.values(t.logs.scans), t.today);
  if (days != null && days < 30) return null;
  return (
    <InfoRow
      label="Bioimpedância"
      value={days == null ? "registrar a primeira" : `a última foi há ${days} dias`}
      href="/corpo"
    />
  );
}

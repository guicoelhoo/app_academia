"use client";
// Treinos: o calendário, os treinos da semana e o bloco de 4 semanas. O dia de hoje está no Início;
// calorias e passos, em Nutrição; recuperação, em Progresso.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { BottomSheet } from "@/components/BottomSheet";
import { MusclePair } from "@/components/MuscleFigure";
import { QuickActions } from "@/components/QuickActions";
import { SwapList } from "@/components/SwapList";
import { WeeklyCalendar } from "@/components/WeeklyCalendar";
import { HowToButton, HowToRow, useHowTo } from "@/components/HowTo";
import { WorkoutCard } from "@/components/WorkoutCard";
import { Icon } from "@/components/ui/Icon";
import { Button, CheckRow, Chip, Fold, SectionTitle, cx } from "@/components/ui/primitives";
import { addDays, programDow, sundayOf } from "@/domain/dates";
import { DOW_P, fmt } from "@/domain/format";
import { codeAt, groupsOf, weekOf } from "@/domain/program/calendar";
import { PREP } from "@/domain/program/prep";
import type { WorkoutCode } from "@/domain/program/schema";
import { canRegisterOn, pastOptions } from "@/domain/schedule";
import { doneList, weekMainProgress } from "@/domain/training";
import { useTraining, type Training } from "@/store/useTraining";

export default function Treinos() {
  const t = useTraining();
  if (!t)
    return (
      <div className="grid gap-6 pt-4" aria-busy="true" aria-label="Carregando">
        <div className="h-16 rounded-xl bg-card" />
        <div className="h-24 rounded-xl bg-card" />
        <div className="h-72 rounded-xl bg-card" />
      </div>
    );
  return <TreinosView t={t} />;
}

function TreinosView({ t }: { t: Training }) {
  const { program, logs, today } = t;
  const [sel, setSel] = useState(today);
  const [sunday, setSunday] = useState(sundayOf(today));
  // Dia do bloco do card cujo menu "…" está aberto.
  const [menu, setMenu] = useState<number | null>(null);
  const [registering, setRegistering] = useState(false);
  const router = useRouter();

  const { schedule } = t;
  const inBlock = t.todayIdx >= 0 && !schedule.finished;
  const cw = t.week;
  // Semana que está sendo vista: a escolhida nos cards, a do treino do dia selecionado ou a atual.
  const [picked, setPicked] = useState<number | null>(null);
  const selSlot = schedule.slotOn(sel);
  const vw = picked ?? (selSlot != null ? weekOf(selSlot) : cw);
  // Só o dia sem treino precisa de explicação: o que tem aparece marcado na lista.
  const empty =
    sel === today || selSlot != null || t.idxOf(sel) < 0
      ? null
      : `${DOW_P[programDow(sel)]}, ${fmt(sel)}: ${
          schedule.missedOn(sel)
            ? "sem treino. O previsto seguiu na fila."
            : schedule.finished && sel > schedule.end
              ? "depois do bloco."
              : "descanso."
        }`;

  const canRegister =
    canRegisterOn(program, t.start, today, schedule, sel) &&
    pastOptions(program, t.start, logs.sessions, schedule, sel).length > 0;

  /** Abre uma semana do bloco: a atual volta para hoje; outra vai ao primeiro treino dela. */
  function openWeek(n: number) {
    const slot = [...Array(7).keys()].map((x) => n * 7 + x).find((x) => schedule.dateOf(x));
    const iso = n === cw && inBlock ? today : slot != null ? t.dateOf(slot) : today;
    setPicked(n);
    setSel(iso);
    setSunday(sundayOf(iso));
  }

  return (
    <div className="grid gap-8">
      <AppHeader title="Treinos" action={<QuickActions t={t} />} />
      <WeeklyCalendar
        sunday={sunday}
        today={today}
        selected={sel}
        onSelect={(iso) => {
          setPicked(null);
          setSel(iso);
        }}
        onShiftWeek={(d) => setSunday(addDays(sunday, d * 7))}
        dayInfo={(iso) => {
          const i = schedule.slotOn(iso);
          const c = i != null ? codeAt(program, i) : null;
          return {
            scheduled: !!c,
            done: !!(i != null && logs.sessions[i]?.doneOn),
            label: c ? program.templates[c].name : undefined,
          };
        }}
      />
      {empty ? (
        <div className="-mt-4 grid gap-3">
          <p className="text-ink-2" role="status">
            {empty[0].toUpperCase() + empty.slice(1)}
          </p>
          {canRegister ? (
            <Button block onClick={() => setRegistering(true)}>
              Registrar treino deste dia
            </Button>
          ) : null}
        </div>
      ) : null}
      {t.todayIdx < 0 ? <BeforeBlock t={t} /> : null}
      {schedule.finished ? (
        <section className="grid gap-3">
          <SectionTitle
            title="Bloco concluído"
            aside={`${doneList(program, logs.sessions).length} treinos`}
          />
          <Button variant="primary" block onClick={() => router.push("/proximo-bloco")}>
            Começar próximo bloco
          </Button>
        </section>
      ) : null}

      <section className="grid gap-3">
        <SectionTitle title="Treinos da semana" aside={`semana ${vw + 1} de 4`} />
        <div className="grid">
          {/* Uma linha por dia de treino (o mesmo treino pode cair em dois dias, ex.: ABC 2×). */}
          {program.weekPattern.map((code, slot) => {
            if (!code) return null;
            const tpl = program.templates[code];
            const idx = vw * 7 + slot;
            // Data em que foi feito ou a prevista na fila (o Extra atrasado fica sem data).
            const when = schedule.dateOf(idx);
            const day = when ? DOW_P[programDow(when)] : null;
            const n = tpl.main.length + tpl.acc.length;
            const done = logs.sessions[idx]?.doneOn;
            return (
              <WorkoutCard
                key={slot}
                title={tpl.name}
                subtitle={`${when ? `${day}, ${fmt(when)}` : "ficou de fora"}${done ? "" : ` · ${n} ${n === 1 ? "exercício" : "exercícios"}`}${tpl.bonus ? " · bônus" : ""}`}
                highlighted={idx === t.activeIdx}
                selected={sel !== today && idx === selSlot}
                badge={
                  done ? (
                    <Chip>
                      <Icon name="check" size={18} className="text-acc" /> Feito
                    </Chip>
                  ) : null
                }
                figure={
                  <MusclePair
                    groups={groupsOf(program, code).slice(0, 4)}
                    className="h-14 flex-none"
                  />
                }
                onOpen={() => router.push(`/treino/${idx}`)}
                onMenu={() => setMenu(idx)}
              />
            );
          })}
        </div>
      </section>

      <section className="grid gap-3">
        <SectionTitle title="Bloco de 4 semanas" aside={`${fmt(t.start)} – ${fmt(schedule.end)}`} />
        <div className="grid grid-cols-4 gap-3">
          {program.weeks.map((w, n) => {
            const p = weekMainProgress(program, logs.sessions, n);
            // Semana que está sendo vista: card inteiro em laranja.
            const now = n === vw;
            return (
              <button
                key={n}
                onClick={() => openWeek(n)}
                className={cx("press grid gap-1 text-left", !now && "text-mute")}
                aria-label={`Semana ${n + 1}, ${w.theme}: ${p.done} de ${p.total} treinos${now ? " (em exibição)" : ""}`}
                aria-pressed={now}
              >
                <span className="mb-1.5 block h-1.5 overflow-hidden rounded-full bg-card-3">
                  <i
                    className="block h-full rounded-full bg-acc"
                    style={{ width: `${(p.done / p.total) * 100}%` }}
                  />
                </span>
                <b className={cx("text-sm", now ? "font-bold" : "font-normal")}>Semana {n + 1}</b>
                <small className="text-xs text-mute">
                  {p.done} de {p.total}
                </small>
              </button>
            );
          })}
        </div>
        <p className="text-sm text-mute">
          {program.weeks[vw].theme}, {program.weeks[vw].rpe}. {program.weeks[vw].note}
        </p>
      </section>

      <Link
        href="/montar?proximo=1&importar=1"
        className="press grid grid-cols-[1fr_auto] items-center gap-3 border-y border-line py-4"
      >
        <span className="grid gap-0.5">
          <b>Importar minha ficha</b>
          <small className="text-sm text-mute">
            Cole um treino novo. Ele troca as fichas atuais a partir de uma segunda-feira.
          </small>
        </span>
        <Icon name="right" size={20} className="text-mute" />
      </Link>

      <div>
        <Mobility t={t} />
        <Fold title="Por que a semana 4 é mais leve">
          <p className="text-mute">{program.recovery.deload}</p>
        </Fold>
      </div>

      <BottomSheet
        open={registering}
        onClose={() => setRegistering(false)}
        title={`Treino de ${DOW_P[programDow(sel)]}, ${fmt(sel)}`}
      >
        {registering ? <SwapList t={t} past={sel} onPick={() => setRegistering(false)} /> : null}
      </BottomSheet>
      <BottomSheet
        open={menu != null}
        onClose={() => setMenu(null)}
        title={menu != null ? program.templates[codeAt(program, menu)!].title : ""}
      >
        {menu != null ? (
          <FichaMenu t={t} code={codeAt(program, menu)!} idx={menu} close={() => setMenu(null)} />
        ) : null}
      </BottomSheet>
    </div>
  );
}

function FichaMenu({
  t,
  code,
  idx: nx,
  close,
}: {
  t: Training;
  code: WorkoutCode;
  idx: number;
  close: () => void;
}) {
  const router = useRouter();
  const tpl = t.program.templates[code];
  const times = doneList(t.program, t.logs.sessions).filter((x) => x.code === code).length;
  return (
    <div className="grid gap-2">
      <p className="text-mute">
        {groupsOf(t.program, code).join(" · ")} · {tpl.main.length + tpl.acc.length} exercícios ·
        feito {times}×
      </p>
      <Button
        variant="primary"
        block
        onClick={() => {
          close();
          router.push(`/treino/${nx}`);
        }}
      >
        Ver ficha · {DOW_P[programDow(t.dateOf(nx))]}, {fmt(t.dateOf(nx))}
      </Button>
      <Button
        block
        onClick={() => {
          close();
          router.push(`/progresso?ficha=${code}`);
        }}
      >
        <Icon name="chart" size={20} /> Ver evolução desta ficha
      </Button>
    </div>
  );
}

/** O bloco ainda não abriu: o que dá para adiantar. */
function BeforeBlock({ t }: { t: Training }) {
  const { logs } = t;
  const days = -t.todayIdx;
  return (
    <section className="grid gap-3">
      <SectionTitle
        title={`O bloco começa ${DOW_P[programDow(t.start)]}, ${fmt(t.start)}`}
        aside={days === 1 ? "falta 1 dia" : `faltam ${days} dias`}
      />
      <div className="grid gap-2">
        {PREP.map((x, n) => (
          <CheckRow
            key={n}
            checked={!!logs.prep[n]}
            onToggle={() => logs.setPrep(String(n), !logs.prep[n])}
            label={x}
          />
        ))}
      </div>
    </section>
  );
}

/** Em dia de descanso, o que fazer hoje, para marcar. Nos outros, as rotinas para consultar. */
function Mobility({ t }: { t: Training }) {
  const { program, logs } = t;
  const { flows, offDay } = program.recovery;
  const how = useHowTo();
  const i = t.todayIdx;
  // O registro usa o número do dia no bloco: só em descanso dentro dos 28 dias, num dia sem ficha.
  const canCheck = i >= 0 && i < 28 && t.activeIdx < 0 && !codeAt(program, i);
  if (!canCheck)
    return (
      <Fold title="Mobilidade nas folgas">
        <p className="text-mute">{offDay}</p>
        {flows.map((f) => (
          <div key={f.name} className="grid gap-1.5">
            <b>
              {f.name} · {f.min} min
            </b>
            <ul className="grid gap-1.5 text-sm">
              {f.items.map((x) => {
                const r = how.row(x);
                return (
                  <li key={x} className="flex min-h-11 items-center justify-between gap-3">
                    <span className="grid leading-snug">
                      {r.label}
                      {r.sub ? <small className="text-sm text-mute">{r.sub}</small> : null}
                    </span>
                    {r.onHowTo ? <HowToButton of={r.label} onClick={r.onHowTo} /> : null}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        {how.sheet}
      </Fold>
    );
  const flow = flows[(weekOf(i) * 2 + programDow(t.today)) % flows.length];
  const checked = logs.sessions[i]?.checked ?? {};
  const toggle = (k: string) => {
    const next = { ...checked };
    if (next[k]) delete next[k];
    else next[k] = true;
    logs.updateSession(i, { checked: next });
  };
  return (
    <Fold title="Hoje é descanso: mobilidade">
      <CheckRow
        checked={!!checked.walk}
        onToggle={() => toggle("walk")}
        label="Caminhada de 30 a 40 min"
      />
      <b>
        {flow.name} · {flow.min} min
      </b>
      {flow.items.map((x, n) => (
        <HowToRow
          key={n}
          {...how.row(x)}
          checked={!!checked[`m${n}`]}
          onToggle={() => toggle(`m${n}`)}
        />
      ))}
      {how.sheet}
    </Fold>
  );
}

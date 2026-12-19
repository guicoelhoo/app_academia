"use client";
// Treinos: visão do dia com todas as interações. Porte de Treinos(), heroCard() e ringsFor().
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { BottomSheet } from "@/components/BottomSheet";
import { MetricList, MetricRow } from "@/components/MetricRow";
import { ExerciseThumb } from "@/components/ExerciseArt";
import { MusclePair } from "@/components/MuscleFigure";
import { RecoveryMap } from "@/components/RecoveryMap";
import { QuickActions, StepsForm } from "@/components/QuickActions";
import { WeeklyCalendar } from "@/components/WeeklyCalendar";
import { WorkoutCard } from "@/components/WorkoutCard";
import { Icon } from "@/components/ui/Icon";
import {
  Button,
  Card,
  CheckRow,
  Chip,
  Fold,
  Scoreboard,
  SectionTitle,
  cx,
} from "@/components/ui/primitives";
import { addDays, parseISO, programDow, sundayOf } from "@/domain/dates";
import { DOW, DOW_P, fmt, fmtLong, nf, short } from "@/domain/format";
import { codeAt, exerciseList, groupsOf, weekOf } from "@/domain/program/calendar";
import type { WorkoutCode } from "@/domain/program/schema";
import { mealsTotals } from "@/domain/nutrition";
import {
  doneList,
  previousVolume,
  progressOf,
  sessionVolume,
  weekMainProgress,
} from "@/domain/training";
import { mealsDayOf } from "@/store/logs";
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
  const [stepsOpen, setStepsOpen] = useState(false);
  // Dia do bloco do card cujo menu "…" está aberto.
  const [menu, setMenu] = useState<number | null>(null);
  const router = useRouter();

  const { schedule } = t;
  const inBlock = t.todayIdx >= 0 && !schedule.finished;
  const cw = t.week;
  // Semana que está sendo vista: a escolhida nos cards, a do treino do dia selecionado ou a atual.
  const [picked, setPicked] = useState<number | null>(null);
  const selSlot = schedule.slotOn(sel);
  const vw = picked ?? (selSlot != null ? weekOf(selSlot) : cw);
  const title = sel === today ? "Treinos" : `${DOW[parseISO(sel).getDay()]}, ${fmt(sel)}`;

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
      <AppHeader title={title} action={<QuickActions t={t} />} />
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
      <DayCard t={t} d={sel} />
      <DayMetrics t={t} d={sel} onSteps={() => setStepsOpen(true)} />

      {sel === today && inBlock ? <Recovery t={t} /> : null}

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

      <section className="grid gap-3">
        <SectionTitle
          title="Treinos da semana"
          aside={`semana ${vw + 1}${vw === cw && inBlock ? " · atual" : ""}`}
        />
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
                subtitle={`${when ? `${day}, ${fmt(when)}` : "ficou de fora"} · ${n} exercícios${tpl.bonus ? " · bônus" : ""}`}
                highlighted={idx === t.activeIdx}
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

      <div>
        <Fold title="Mobilidade nas folgas">
          <p className="text-mute">{program.recovery.offDay}</p>
          {program.recovery.flows.map((f) => (
            <div key={f.name} className="grid gap-1.5">
              <b>
                {f.name} · {f.min} min
              </b>
              <ul className="grid gap-1.5 text-sm">
                {f.items.map((x) => (
                  <li
                    key={x}
                    className="relative pl-4 before:absolute before:top-[0.6em] before:left-0 before:size-1.5 before:rounded-full before:bg-dim"
                  >
                    {x}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Fold>
        <Fold title="Por que a semana 4 é mais leve">
          <p className="text-mute">{program.recovery.deload}</p>
        </Fold>
        <Fold title="O que é RPE">
          <p className="text-mute">{program.rpeExplain}</p>
        </Fold>
      </div>

      <BottomSheet open={stepsOpen} onClose={() => setStepsOpen(false)} title="Passos do dia">
        {stepsOpen ? (
          <StepsForm t={t} date={sel <= today ? sel : today} onDone={() => setStepsOpen(false)} />
        ) : null}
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

function DayMetrics({ t, d, onSteps }: { t: Training; d: string; onSteps: () => void }) {
  const router = useRouter();
  const { program, logs } = t;
  const TG = program.nutrition.targets;
  const i = t.schedule.slotOn(d) ?? -1,
    c = codeAt(program, i);
  const m = mealsTotals(program, mealsDayOf(logs, d));
  const steps = logs.daily[d]?.steps ?? 0;
  const vol = c ? sessionVolume(program, logs.sessions, i) : 0;
  const pv = c ? previousVolume(program, logs.sessions, i) : 0;
  const sp = c ? progressOf(program, logs.sessions, i) : null;
  const goal = program.nutrition.stepsGoal;
  return (
    <MetricList label="Métricas do dia">
      <MetricRow
        label="Calorias"
        value={m.kcal}
        max={TG.kcal}
        text={short(m.kcal)}
        sub={m.kcal >= TG.kcalMin ? "na meta" : `faltam ${nf(TG.kcal - m.kcal)}`}
        onClick={() => router.push("/nutricao")}
      />
      <MetricRow
        label="Volume"
        value={pv ? vol : (sp?.setsDone ?? 0)}
        max={pv || sp?.setsTotal || 1}
        text={short(vol)}
        sub={
          !c
            ? "descanso"
            : pv
              ? vol >= pv
                ? "superou"
                : `faltam ${short(pv - vol)}`
              : vol
                ? "kg"
                : "meta: 1º treino"
        }
      />
      <MetricRow
        label="Séries"
        value={sp?.setsDone ?? 0}
        max={sp?.setsTotal ?? 1}
        text={sp ? String(sp.setsDone) : "–"}
        sub={
          sp
            ? sp.setsDone >= sp.setsTotal
              ? "completo"
              : `faltam ${sp.setsTotal - sp.setsDone}`
            : "descanso"
        }
      />
      <MetricRow
        label="Passos"
        value={steps}
        max={goal}
        text={short(steps)}
        sub={steps >= goal ? "na meta" : `faltam ${nf(goal - steps)}`}
        onClick={onSteps}
      />
    </MetricList>
  );
}

// Preparação antes do bloco começar (vale para qualquer programa).
const PREP = [
  "Pesar em jejum e registrar",
  "Fotos de frente, lado e costas, com a mesma luz",
  "Conhecer os exercícios do primeiro treino",
  "Medir a cintura com fita métrica, na altura do umbigo",
];

function DayCard({ t, d }: { t: Training; d: string }) {
  const router = useRouter();
  const [expand, setExpand] = useState(false);
  const { program, logs, today } = t;
  const i = t.idxOf(d);
  const isToday = d === today;
  const shell = "grid gap-4";

  if (i < 0) {
    return (
      <article className={shell}>
        <span className="text-mute">{isToday ? "Hoje" : fmtLong(d)} · antes do bloco</span>
        <h2 className="text-[30px] text-balance">
          O bloco começa {DOW_P[programDow(t.start)]}, {fmt(t.start)}
        </h2>
        <p className="text-mute">
          Faltam {-i} {-i === 1 ? "dia" : "dias"}. Se treinar antes, use o plano antigo com RPE 7,
          sem buscar recorde.
        </p>
        {isToday ? (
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
        ) : null}
        <Button block onClick={() => router.push("/treino/0")}>
          Ver o primeiro treino
        </Button>
      </article>
    );
  }
  const show = t.schedule.slotOn(d) ?? -1;
  const c = codeAt(program, show);
  if (!c && t.schedule.finished && d >= today) {
    return (
      <article className={shell}>
        <span className="text-mute">Bloco concluído</span>
        <h2 className="text-[30px]">
          {doneList(program, logs.sessions).length} treinos registrados
        </h2>
        <p className="text-mute">O próximo bloco começa com as cargas que você alcançou neste.</p>
        <Button variant="primary" block onClick={() => router.push("/proximo-bloco")}>
          Começar próximo bloco
        </Button>
      </article>
    );
  }

  if (!c) {
    // O check da mobilidade usa o número do dia no bloco: só em dia de descanso dentro dos 28 dias.
    const canCheck = isToday && i < 28 && !codeAt(program, i);
    const s = (canCheck || !codeAt(program, i) ? logs.sessions[i] : null) ?? {
      checked: {},
      weights: {},
    };
    const missed = t.schedule.missedOn(d);
    const [late] = isToday ? t.schedule.overdue : [];
    const flow =
      program.recovery.flows[(weekOf(i) * 2 + programDow(d)) % program.recovery.flows.length];
    const toggle = (k: string) => {
      const checked = { ...s.checked };
      if (checked[k]) delete checked[k];
      else checked[k] = true;
      logs.updateSession(i, { checked });
    };
    return (
      <article className={shell}>
        <span className="text-mute">{isToday ? `Hoje, semana ${t.week + 1}` : fmtLong(d)}</span>
        <h2 className="text-[30px]">{missed ? "Sem treino neste dia" : "Dia de descanso"}</h2>
        <p className="text-mute">
          {missed
            ? "O treino que estava previsto seguiu na fila, para o próximo dia de treino."
            : `Descanso ativo: 30 a 40 min de caminhada e ${flow.name.toLowerCase()} (${flow.min} min).`}
        </p>
        {late != null ? (
          <>
            <p className="text-ink-2">
              {t.schedule.overdue.length === 1
                ? "Um treino ficou para trás"
                : `${t.schedule.overdue.length} treinos ficaram para trás`}
              . O próximo da fila é {program.templates[codeAt(program, late)!].name}, previsto para{" "}
              {DOW_P[programDow(t.dateOf(late))]}, {fmt(t.dateOf(late))}. Se quiser, dá para fazer
              hoje.
            </p>
            <Button
              variant="primary"
              block
              onClick={() => {
                logs.setMakeup({ date: today, idx: late });
                router.push(`/treino/${late}`);
              }}
            >
              Fazer {program.templates[codeAt(program, late)!].name} hoje
            </Button>
          </>
        ) : null}
        <div className={cx("grid gap-2", missed && "hidden")}>
          <CheckRow
            checked={!!s.checked.walk}
            onToggle={() => toggle("walk")}
            label="Caminhada de 30 a 40 min"
            disabled={!canCheck}
          />
          {flow.items.map((x, n) => (
            <CheckRow
              key={n}
              checked={!!s.checked[`m${n}`]}
              onToggle={() => toggle(`m${n}`)}
              label={x}
              disabled={!canCheck}
            />
          ))}
        </div>
      </article>
    );
  }

  const tpl = program.templates[c];
  const wk = weekOf(show);
  const s = logs.sessions[show];
  const pr = progressOf(program, logs.sessions, show);
  const n = tpl.main.length + tpl.acc.length;
  const editable = show === t.activeIdx && !s?.doneOn;
  const label = isToday ? "Treino de hoje" : `Treino de ${DOW_P[programDow(d)]}`;
  const status = s?.doneOn ? (
    <Chip>
      <Icon name="check" size={18} className="text-acc" /> Concluído
    </Chip>
  ) : tpl.bonus ? (
    <Chip>Bônus</Chip>
  ) : null;

  return (
    <article className={shell}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-mute">
          {label}, semana {wk + 1}
        </span>
        {status}
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="grid min-w-0 gap-1.5">
          <Scoreboard>{tpl.name}</Scoreboard>
          <p className="text-ink-2">{groupsOf(program, c).slice(0, 4).join(", ")}</p>
          <p className="text-mute">
            {n} exercícios, ~{tpl.minutes[wk]} min, {program.weeks[wk].rpe}
          </p>
        </div>
        <MusclePair groups={groupsOf(program, c).slice(0, 4)} className="h-[120px] flex-none" />
      </div>
      {pr.done ? (
        <div className="h-1.5 overflow-hidden rounded-full bg-card-3">
          <i
            className="block h-full rounded-full bg-acc"
            style={{ width: `${Math.round((pr.done / pr.total) * 100)}%` }}
          />
        </div>
      ) : null}
      <div className="grid grid-cols-[1fr_auto] gap-2.5">
        <Button variant="primary" onClick={() => router.push(`/treino/${show}`)}>
          {s?.doneOn
            ? "Ver treino"
            : editable
              ? pr.done
                ? "Continuar treino"
                : "Começar treino"
              : "Ver treino"}
        </Button>
        <Button
          onClick={() => setExpand(!expand)}
          aria-expanded={expand}
          aria-label={expand ? "Esconder exercícios" : "Ver exercícios"}
        >
          <Icon name={expand ? "left" : "down"} size={20} />
        </Button>
      </div>
      {expand ? (
        <ul className="grid">
          {exerciseList(program, c, wk).map((e) => (
            <li
              key={e.id}
              className="grid grid-cols-[48px_1fr_auto] items-center gap-3 border-t border-line py-2"
            >
              <ExerciseThumb name={e.name} group={e.g} size="sm" />
              <span>
                <b className="text-sm leading-tight font-bold">{e.name.split(" (")[0]}</b>
                <small className="block text-xs text-mute">{e.g}</small>
              </span>
              <span className="text-xs font-bold whitespace-nowrap text-ink-2">
                {e.p.s}×{String(e.p.r).split(" ")[0]}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}

function Recovery({ t }: { t: Training }) {
  const { logs, today, program } = t;
  const day = logs.daily[today] ?? {};
  const sore = day.soreness;
  return (
    <Card>
      <SectionTitle title="Recuperação" aside="hoje" />
      <RecoveryMap t={t} />
      <CheckRow
        checked={!!day.slept_well}
        onToggle={() => logs.setDaily(today, { slept_well: !day.slept_well })}
        label="Dormi de 7 a 9 h esta noite"
        sub={program.recovery.sleep}
      />
      <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
        <span>
          Dor muscular geral: <b className="text-ink">{sore ?? "–"}/10</b>
        </span>
        <input
          type="range"
          min={1}
          max={10}
          value={sore ?? 3}
          onChange={(e) => logs.setDaily(today, { soreness: Number(e.target.value) })}
          aria-label="Dor muscular de 1 a 10"
          className="h-10 w-full accent-acc"
        />
      </label>
    </Card>
  );
}

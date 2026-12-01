"use client";
// Treinos: visão do dia com todas as interações. Porte de Treinos(), heroCard() e ringsFor().
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { BottomSheet } from "@/components/BottomSheet";
import { ProgressRing, RingRow } from "@/components/ProgressRing";
import { QuickActions, StepsForm } from "@/components/QuickActions";
import { WeeklyCalendar } from "@/components/WeeklyCalendar";
import { WorkoutCard } from "@/components/WorkoutCard";
import { Icon } from "@/components/ui/Icon";
import { Button, Card, CheckRow, Chip, SectionTitle, cx } from "@/components/ui/primitives";
import { addDays, parseISO, programDow, sundayOf } from "@/domain/dates";
import { DOW, DOW_P, fmt, fmtLong, nf, short } from "@/domain/format";
import { BLOCK_DAYS, codeAt, exerciseList, groupsOf, weekOf } from "@/domain/program/calendar";
import type { WorkoutCode } from "@/domain/program/schema";
import { mealsTotals } from "@/domain/nutrition";
import {
  doneList,
  makeupOptions,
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
        <div className="h-16 rounded-2xl bg-card" />
        <div className="h-24 rounded-2xl bg-card" />
        <div className="h-72 rounded-card bg-card" />
      </div>
    );
  return <TreinosView t={t} />;
}

function TreinosView({ t }: { t: Training }) {
  const { program, logs, today } = t;
  const [sel, setSel] = useState(today);
  const [sunday, setSunday] = useState(sundayOf(today));
  const [stepsOpen, setStepsOpen] = useState(false);
  const [menu, setMenu] = useState<WorkoutCode | null>(null);
  const router = useRouter();

  const ti = t.todayIdx;
  const cw = ti < 0 ? 0 : Math.min(3, weekOf(ti));
  const title = sel === today ? "Treinos" : `${DOW[parseISO(sel).getDay()]}, ${fmt(sel)}`;
  const codes = program.weekPattern.filter((c): c is WorkoutCode => !!c);

  function jumpTo(iso: string) {
    setSel(iso);
    setSunday(sundayOf(iso));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="grid gap-6">
      <AppHeader
        title={title}
        streak={t.streak}
        action={
          <Link
            href="/perfil"
            aria-label="Perfil e configurações"
            className="press grid size-11 place-items-center rounded-full"
          >
            <Icon name="menu" />
          </Link>
        }
      />
      <WeeklyCalendar
        sunday={sunday}
        today={today}
        selected={sel}
        onSelect={setSel}
        onShiftWeek={(d) => setSunday(addDays(sunday, d * 7))}
        dayInfo={(iso) => {
          const i = t.idxOf(iso),
            c = codeAt(program, i);
          return {
            scheduled: !!c,
            done: !!(c && logs.sessions[i]?.doneOn),
            label: c ? program.templates[c].name : undefined,
          };
        }}
      />
      <DayRings t={t} d={sel} onSteps={() => setStepsOpen(true)} />
      <DayCard t={t} d={sel} />

      {sel === today && ti >= 0 && ti < BLOCK_DAYS ? <Recovery t={t} /> : null}

      <section className="grid gap-3">
        <SectionTitle title="Meus treinos" aside={`${codes.length} fichas`} />
        <div className="grid grid-cols-2 gap-3">
          {codes.map((code) => {
            const tpl = program.templates[code];
            const day = DOW_P[program.weekPattern.indexOf(code)];
            const n = tpl.main.length + tpl.acc.length;
            return (
              <WorkoutCard
                key={code}
                title={`${day[0].toUpperCase() + day.slice(1)} · ${tpl.name}`}
                subtitle={`${n} exercícios${tpl.bonus ? " · bônus" : ""}`}
                icons={[...tpl.main, ...tpl.acc].map((e) => e.ico)}
                onOpen={() => router.push(`/treino/${nextOf(t, code)}`)}
                onMenu={() => setMenu(code)}
              />
            );
          })}
        </div>
      </section>

      <section className="grid gap-3">
        <SectionTitle
          title="Bloco de 4 semanas"
          aside={`${fmt(t.start)} – ${fmt(t.dateOf(BLOCK_DAYS - 1))}`}
        />
        <div className="grid grid-cols-4 gap-2">
          {program.weeks.map((w, n) => {
            const p = weekMainProgress(program, logs.sessions, n);
            return (
              <button
                key={n}
                onClick={() => jumpTo(t.dateOf(n * 7))}
                className={cx(
                  "press grid gap-0.5 rounded-2xl border bg-card px-2.5 py-3 text-left",
                  n === cw ? "border-line-2" : "border-line",
                )}
                aria-label={`Semana ${n + 1}, ${w.theme}: ${p.done} de ${p.total} treinos`}
              >
                <b className="text-[15px]">S{n + 1}</b>
                <small className="text-xs font-semibold text-mute">{w.theme}</small>
                <small className="text-xs font-semibold text-mute">
                  {p.done}/{p.total}
                </small>
                <span className="mt-1 h-1.5 overflow-hidden rounded-full bg-card-3">
                  <i
                    className="block h-full rounded-full bg-acc"
                    style={{ width: `${(p.done / p.total) * 100}%` }}
                  />
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-sm text-mute">
          {program.weeks[cw].rpe} · {program.weeks[cw].note}
        </p>
      </section>

      <Fold title="Mobilidade nas folgas">
        <p className="text-mute">{program.recovery.offDay}</p>
        {program.recovery.flows.map((f) => (
          <div key={f.name} className="grid gap-1.5">
            <b>
              {f.name} · {f.min} min
            </b>
            <ul className="grid gap-1.5 text-[15px]">
              {f.items.map((x) => (
                <li
                  key={x}
                  className="relative pl-4 before:absolute before:top-[0.6em] before:left-0 before:size-1.5 before:rounded-full before:bg-acc"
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

      <QuickActions t={t} />

      <BottomSheet open={stepsOpen} onClose={() => setStepsOpen(false)} title="Passos do dia">
        {stepsOpen ? (
          <StepsForm t={t} date={sel <= today ? sel : today} onDone={() => setStepsOpen(false)} />
        ) : null}
      </BottomSheet>
      <BottomSheet
        open={menu != null}
        onClose={() => setMenu(null)}
        title={menu ? program.templates[menu].title : ""}
      >
        {menu ? <FichaMenu t={t} code={menu} close={() => setMenu(null)} /> : null}
      </BottomSheet>
    </div>
  );
}

/** Próximo dia (a partir de hoje) com essa ficha; se não houver, o último. */
function nextOf(t: Training, code: WorkoutCode) {
  const from = Math.max(0, t.todayIdx);
  for (let n = from; n < BLOCK_DAYS; n++) if (codeAt(t.program, n) === code) return n;
  for (let n = BLOCK_DAYS - 1; n >= 0; n--) if (codeAt(t.program, n) === code) return n;
  return 0;
}

function FichaMenu({ t, code, close }: { t: Training; code: WorkoutCode; close: () => void }) {
  const router = useRouter();
  const tpl = t.program.templates[code];
  const nx = nextOf(t, code);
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
        <Icon name="play" size={20} /> Ver ficha · {DOW_P[nx % 7]}, {fmt(t.dateOf(nx))}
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

function DayRings({ t, d, onSteps }: { t: Training; d: string; onSteps: () => void }) {
  const router = useRouter();
  const { program, logs } = t;
  const TG = program.nutrition.targets;
  const i = t.idxOf(d),
    c = codeAt(program, i);
  const m = mealsTotals(program, mealsDayOf(logs, d));
  const steps = logs.daily[d]?.steps ?? 0;
  const vol = c ? sessionVolume(program, logs.sessions, i) : 0;
  const pv = c ? previousVolume(program, logs.sessions, i) : 0;
  const sp = c ? progressOf(program, logs.sessions, i) : null;
  const goal = program.nutrition.stepsGoal;
  return (
    <RingRow label="Métricas do dia">
      <ProgressRing
        label="Calorias"
        value={m.kcal}
        max={TG.kcal}
        text={short(m.kcal)}
        sub={m.kcal >= TG.kcalMin ? "na meta" : `faltam ${nf(TG.kcal - m.kcal)}`}
        onClick={() => router.push("/nutricao")}
      />
      <ProgressRing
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
      <ProgressRing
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
      <ProgressRing
        label="Passos"
        value={steps}
        max={goal}
        text={short(steps)}
        sub={steps >= goal ? "na meta" : `faltam ${nf(goal - steps)}`}
        onClick={onSteps}
      />
    </RingRow>
  );
}

const PREP = [
  "Pesar em jejum e registrar",
  "Fita métrica nas duas coxas, 15 cm acima da patela",
  "Teste de leg press unilateral: mesma carga, reps até a falha técnica em cada perna",
  "Fotos de frente, lado e costas",
];

function DayCard({ t, d }: { t: Training; d: string }) {
  const router = useRouter();
  const [expand, setExpand] = useState(false);
  const { program, logs, today } = t;
  const i = t.idxOf(d);
  const isToday = d === today;
  const shell =
    "relative grid gap-3.5 overflow-hidden rounded-3xl border border-line-2 bg-card p-5";

  if (i < 0) {
    return (
      <article className={shell}>
        <span className="text-[13px] font-bold text-acc-2">
          {isToday ? "Hoje" : fmtLong(d)} · antes do bloco
        </span>
        <h2 className="text-[30px] leading-[1.05]">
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
          <Icon name="play" size={20} /> Ver o primeiro treino
        </Button>
      </article>
    );
  }
  if (i >= BLOCK_DAYS) {
    return (
      <article className={shell}>
        <span className="text-[13px] font-bold text-acc-2">Bloco concluído</span>
        <h2 className="text-[30px]">
          {doneList(program, logs.sessions).length} treinos registrados
        </h2>
        <p className="text-mute">Seus números ficam no Progresso para montar o próximo bloco.</p>
      </article>
    );
  }

  const show = isToday && logs.makeup?.date === today ? logs.makeup.idx : i;
  const c = codeAt(program, show);

  if (!c) {
    const s = logs.sessions[i] ?? { checked: {}, weights: {} };
    const flow =
      program.recovery.flows[(weekOf(i) * 2 + programDow(d)) % program.recovery.flows.length];
    const missed = isToday ? makeupOptions(program, logs.sessions, i, today, logs.makeup) : [];
    const toggle = (k: string) => {
      const checked = { ...s.checked };
      if (checked[k]) delete checked[k];
      else checked[k] = true;
      logs.updateSession(i, { checked });
    };
    return (
      <article className={shell}>
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-bold text-ink-2">
            {isToday ? "Hoje" : fmtLong(d)} · semana {weekOf(i) + 1}
          </span>
          <span className="grid size-12 place-items-center rounded-2xl bg-white/6 text-ink-2">
            <Icon name="moon" />
          </span>
        </div>
        <h2 className="text-[30px]">Dia de descanso</h2>
        <p className="text-mute">
          Descanso ativo: 30 a 40 min de caminhada e {flow.name.toLowerCase()} ({flow.min} min).
        </p>
        {missed.length ? (
          <>
            <p className="rounded-2xl bg-[rgb(234_179_8/0.13)] px-4 py-3 text-sm text-[#FDE68A]">
              Ficou faltando{" "}
              {missed
                .map((x) => `${program.templates[codeAt(program, x)!].name} (${fmt(t.dateOf(x))})`)
                .join(" e ")}
              . Hoje dá para recuperar um, só um.
            </p>
            {missed.map((x) => (
              <Button
                key={x}
                variant="primary"
                block
                onClick={() => {
                  logs.setMakeup({ date: today, idx: x });
                  router.push(`/treino/${x}`);
                }}
              >
                <Icon name="play" size={20} /> Fazer {program.templates[codeAt(program, x)!].name}{" "}
                hoje
              </Button>
            ))}
          </>
        ) : null}
        <div className="grid gap-2">
          <CheckRow
            checked={!!s.checked.walk}
            onToggle={() => toggle("walk")}
            label="Caminhada de 30 a 40 min"
            disabled={!isToday}
          />
          {flow.items.map((x, n) => (
            <CheckRow
              key={n}
              checked={!!s.checked[`m${n}`]}
              onToggle={() => toggle(`m${n}`)}
              label={x}
              disabled={!isToday}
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
  const label =
    show !== i
      ? `Recuperando ${fmt(t.dateOf(show))}`
      : isToday
        ? "Treino de hoje"
        : `Treino de ${DOW_P[programDow(d)]}`;
  const status = s?.doneOn ? (
    <Chip accent>
      <Icon name="check" size={16} strokeWidth={3} /> Concluído
    </Chip>
  ) : show < t.todayIdx ? (
    <Chip>Não feito</Chip>
  ) : tpl.bonus ? (
    <Chip>Bônus</Chip>
  ) : null;

  return (
    <article className={shell}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-bold text-acc-2">
          {label} · Semana {wk + 1} · {program.weeks[wk].theme}
        </span>
        {status}
      </div>
      <h2 className="text-[34px] leading-none">{tpl.name}</h2>
      <p className="font-semibold text-ink-2">{groupsOf(program, c).slice(0, 4).join(" · ")}</p>
      <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold text-mute">
        <span className="inline-flex items-center gap-1.5">
          <Icon name="dumb" size={16} />
          {n} exercícios
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Icon name="timer" size={16} />~{tpl.minutes[wk]} min
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Icon name="bolt" size={16} />
          {program.weeks[wk].rpe}
        </span>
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
          <Icon name="play" size={20} />
          {s?.doneOn
            ? "Ver treino"
            : editable
              ? pr.done
                ? "Continuar treino"
                : "Ver / Iniciar treino"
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
              className="grid grid-cols-[40px_1fr_auto] items-center gap-3 border-t border-line py-2"
            >
              <span className="grid size-10 place-items-center rounded-full bg-[#F4F4F5] text-card">
                <Icon name={e.ico} size={20} strokeWidth={2.2} />
              </span>
              <span>
                <b className="text-[15px] leading-tight font-bold">{e.name.split(" (")[0]}</b>
                <small className="block text-[13px] text-mute">{e.g}</small>
              </span>
              <span className="text-[13px] font-bold whitespace-nowrap text-ink-2">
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
      <SectionTitle title="Recuperação" aside="hoje" size="md" />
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

function Fold({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group grid gap-3.5 rounded-card border border-line bg-card p-5">
      <summary className="flex cursor-pointer list-none items-center justify-between text-[17px] font-extrabold">
        {title}
        <Icon
          name="down"
          size={20}
          className="text-mute transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="mt-3.5 grid gap-3.5">{children}</div>
    </details>
  );
}

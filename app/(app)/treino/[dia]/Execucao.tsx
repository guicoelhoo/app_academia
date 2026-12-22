"use client";
// Execução do treino em tela cheia. Porte de Execucao(), finishSheet() e do cronômetro do legado.
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { ExerciseArt, ExerciseThumb } from "@/components/ExerciseArt";
import { RestTimer, type Rest } from "@/components/RestTimer";
import { Celebrate, type Party } from "@/components/Celebrate";
import { WorkoutRecapView } from "@/components/Recap";
import { Icon } from "@/components/ui/Icon";
import { Button, CheckRow, Chip, cx } from "@/components/ui/primitives";
import { executionAlerts } from "@/domain/alerts";
import { programDow } from "@/domain/dates";
import { DOW_P, fmt, kg, nf, parseNumber } from "@/domain/format";
import {
  BLOCK_DAYS,
  codeAt,
  exerciseList,
  repsNumber,
  restSeconds,
  setKeys,
  weekOf,
  type PlannedExercise,
} from "@/domain/program/calendar";
import { effortText, isFirstWorkout, needsLoad, withLoad } from "@/domain/firstWorkout";
import { mediaFor } from "@/domain/illustrations";
import {
  durationMin,
  loadHint,
  prRepsFor,
  prUpdateFor,
  progressOf,
  trend,
} from "@/domain/training";
import { swapOptions } from "@/domain/schedule";
import {
  alternativesFor,
  loadKey,
  repsFor,
  substituteOf,
  swapPatches,
  swapTargets,
} from "@/domain/substitutes";
import { isTimed, repsKey } from "@/domain/reps";
import type { SessionLog } from "@/domain/types";
import { useTraining, type Training } from "@/store/useTraining";
import { unlockSound } from "@/lib/beep";
import { useWakeLock } from "@/lib/useWakeLock";
import { barFor, getWorkoutPrefs } from "@/lib/workoutPrefs";
import { FindLoadSheet } from "./FindLoadSheet";
import { FinishSheet } from "./FinishSheet";
import { LoadSheet } from "./LoadSheet";
import { SubstituteSheet } from "./SubstituteSheet";

/** Hora atual, só chamada em respostas a toques (nunca durante a renderização). */
const clock = () => Date.now();

const FEEL_LABEL = { easy: "Fácil", right: "Na medida", brutal: "Brutal" } as const;

type SheetKind = "load" | "find" | "swap" | "art";

export function Execucao({ dia }: { dia: number }) {
  const t = useTraining();
  if (!Number.isInteger(dia) || dia < 0 || dia >= BLOCK_DAYS) notFound();
  if (!t)
    return <div className="fixed inset-0 z-40 bg-bg" aria-busy="true" aria-label="Carregando" />;
  if (!codeAt(t.program, dia)) notFound();
  return <ExecucaoView t={t} i={dia} />;
}

function ExecucaoView({ t, i }: { t: Training; i: number }) {
  const router = useRouter();
  const { program, logs, today } = t;
  const when = t.dateOf(i);
  const c = codeAt(program, i)!;
  const tpl = program.templates[c];
  const wk = weekOf(i);
  const W = program.weeks[wk];
  const s: SessionLog = logs.sessions[i] ?? { checked: {}, weights: {} };
  const editable = i === t.activeIdx && !s.doneOn;
  const pr = progressOf(program, logs.sessions, i);
  const tr = editable ? trend(program, logs.sessions, i) : null;
  const alerts = editable
    ? executionAlerts({
        program,
        sessions: logs.sessions,
        i,
        sorenessToday: logs.daily[today]?.soreness,
      })
    : [];
  const first = !s.doneOn && isFirstWorkout(program, logs.sessions);
  const canSwap =
    !s.doneOn &&
    swapOptions(program, logs.sessions, t.schedule, t.todayIdx >= 0, "block").includes(i);
  const activeCode = codeAt(program, t.activeIdx);

  const [rest, setRest] = useState<Rest>(null);
  const [finishing, setFinishing] = useState(false);
  const [recap, setRecap] = useState(false);
  const [party, setParty] = useState<Party>(null);
  // Exercício com a folha de carga, de troca ou da ilustração aberta.
  const [sheet, setSheet] = useState<{ kind: SheetKind; e: PlannedExercise } | null>(null);
  const [prefs] = useState(getWorkoutPrefs);
  useWakeLock(editable && prefs.awake);

  // A execução cobre a tela; a página de trás não rola (no iOS ela puxava a tela junto).
  useEffect(() => {
    const el = document.documentElement;
    const prev = el.style.overflow;
    el.style.overflow = "hidden";
    return () => {
      el.style.overflow = prev;
    };
  }, []);

  function toggle(key: string, restLabel?: string, restSec?: number, e?: PlannedExercise) {
    const on = !s.checked[key];
    const checked = { ...s.checked };
    if (on) checked[key] = true;
    else delete checked[key];
    logs.updateSession(i, { checked, startedAt: s.startedAt ?? (on ? clock() : null) });
    if (on && restSec && prefs.sound) unlockSound();
    // Carga posta por "Achar minha carga" vira recorde quando a série é feita, não antes.
    if (on && e && !substituteOf(s, e.id)) checkPr(e, s.weights[key] ?? "");
    if (on && restSec) setRest({ endsAt: clock() + restSec * 1000, label: restLabel ?? "" });
  }

  function setWeight(key: string, value: string) {
    logs.updateSession(i, { weights: { ...s.weights, [key]: value } });
  }

  function checkPr(e: PlannedExercise, value: string) {
    const up = prUpdateFor(program, logs.prs, c, e.id, value, today, i);
    if (!up) return;
    // As repetições podem ter sido anotadas antes da carga.
    up.record = prRepsFor({ [up.key]: up.record }, s, e, today)?.record ?? up.record;
    logs.setPr(up.key, up.record);
    setParty({
      id: clock(),
      title: "Novo recorde",
      text: `${program.prs.find((p) => p.key === up.key)?.name}: ${kg(up.record.w)}`,
    });
  }

  /** Ao anotar as repetições: se a carga virou recorde hoje, o recorde guarda quantas foram. */
  function checkPrReps(e: PlannedExercise) {
    const up = prRepsFor(logs.prs, s, e, today);
    if (up) logs.setPr(up.key, up.record);
  }

  const openSheet = (kind: SheetKind, e: PlannedExercise) => setSheet({ kind, e });

  function undo() {
    logs.updateSession(i, { doneOn: null, skipAck: false, finishedAt: null });
  }

  function makeup() {
    logs.setMakeup({ date: today, idx: i });
  }

  const exs = exerciseList(program, c, wk);
  const sheetSub = sheet ? substituteOf(s, sheet.e.id) : null;
  const main = exs.filter((e) => e.main),
    acc = exs.filter((e) => !e.main);

  let foot: React.ReactNode;
  if (s.doneOn) {
    const dur = durationMin(s);
    foot = (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Chip>
          <Icon name="check" size={18} className="text-acc" />
          Concluído em {fmt(s.doneOn)}
          {s.feel ? ` · ${FEEL_LABEL[s.feel]}` : ""}
          {dur ? ` · ${dur} min` : ""}
        </Chip>
        <span className="flex flex-none gap-2">
          {i === t.activeIdx || s.doneOn === today ? (
            <Button size="sm" variant="ghost" onClick={undo}>
              Desfazer
            </Button>
          ) : null}
          <Button size="sm" onClick={() => setRecap(true)}>
            Resumo
          </Button>
        </span>
      </div>
    );
  } else if (editable) {
    foot = (
      <Button variant="primary" size="lg" block onClick={() => setFinishing(true)}>
        Finalizar treino
      </Button>
    );
  } else if (canSwap) {
    const instead =
      activeCode && t.activeIdx !== i && !logs.sessions[t.activeIdx]?.doneOn
        ? program.templates[activeCode].name
        : null;
    foot = (
      <div className="grid gap-2">
        <Button variant="primary" size="lg" block onClick={makeup}>
          Fazer este treino hoje
        </Button>
        {wk > t.week ? (
          <p className="text-center text-sm text-warn">
            A semana {t.week + 1} ainda não terminou. Se fizer este agora, o que falta dela continua
            na fila.
          </p>
        ) : instead ? (
          <p className="text-center text-sm text-mute">
            No lugar de {instead}, que passa para o próximo dia de treino.
          </p>
        ) : null}
      </div>
    );
  } else {
    foot = (
      <p className="text-center font-semibold text-mute">
        {t.schedule.trainedToday ? "Você já treinou hoje. Este fica para " : "Disponível "}
        {DOW_P[programDow(when)]}, {fmt(when)}
      </p>
    );
  }

  return (
    <section
      className="fixed inset-0 z-40 flex flex-col bg-bg"
      aria-label={`Execução: ${tpl.title}`}
    >
      <header className="grid gap-2.5 border-b border-line px-4 pt-[calc(var(--safe-t)+8px)] pb-2.5">
        <div className="mx-auto grid w-full max-w-[520px] grid-cols-[44px_1fr_auto] items-center gap-2.5">
          <button
            onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
            aria-label="Voltar"
            className="press -ml-2.5 grid size-11 place-items-center"
          >
            <Icon name="back" />
          </button>
          <div className="min-w-0">
            <h2 className="truncate text-lg">{tpl.title}</h2>
            <small className="block truncate text-sm text-mute">
              {DOW_P[programDow(when)]}, {fmt(when)}, semana {wk + 1}
            </small>
          </div>
          <Elapsed s={s} fallback={tpl.minutes[wk]} />
        </div>
        <div className="mx-auto h-1.5 w-full max-w-[520px] overflow-hidden rounded-full bg-card-3">
          <i
            className="block h-full rounded-full bg-acc transition-[width] duration-300"
            style={{ width: `${Math.round((pr.done / pr.total) * 100)}%` }}
          />
        </div>
      </header>

      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto grid max-w-[520px] gap-5 px-4 pt-4 pb-8">
          {alerts.map((a, n) => (
            <p
              key={n}
              className={cx(
                "rounded-xl px-4 py-3 text-sm leading-relaxed",
                a.tone === "warn" ? "bg-warn-soft text-warn" : "bg-acc-soft text-acc-ink",
              )}
            >
              {a.text}
            </p>
          ))}
          {first ? (
            <FirstWorkoutGuide />
          ) : (
            <details className="group">
              <summary className="cursor-pointer list-none text-sm text-ink-2 underline decoration-dim underline-offset-4">
                O que é RPE? RPE 7 = sobraram 3 repetições
              </summary>
              <p className="mt-1.5 text-sm text-mute">{program.rpeExplain}</p>
            </details>
          )}
          <p className="text-sm text-mute">{W.note}</p>

          <Block title="Aquecimento · 5 a 8 min">
            {tpl.warmup.map((x, n) => (
              <CheckRow
                key={n}
                checked={!!s.checked[`w${n}`]}
                onToggle={() => toggle(`w${n}`)}
                label={x}
                disabled={!editable}
              />
            ))}
          </Block>
          <Block title="Principais">
            {editable ? (
              <p className="text-sm text-mute">
                Anote sempre o peso. As repetições, só quando fizer mais ou menos que a ficha.
              </p>
            ) : null}
            {main.map((e) => (
              <ExerciseCard
                key={e.id}
                e={e}
                {...{ t, i, s, editable, tr, toggle, setWeight, checkPr, checkPrReps, openSheet }}
              />
            ))}
          </Block>
          <Block title="Acessórios">
            {acc.map((e) => (
              <ExerciseCard
                key={e.id}
                e={e}
                {...{ t, i, s, editable, tr, toggle, setWeight, checkPr, checkPrReps, openSheet }}
              />
            ))}
          </Block>
          <Block title="Desaquecimento">
            {tpl.cooldown.map((x, n) => (
              <CheckRow
                key={n}
                checked={!!s.checked[`c${n}`]}
                onToggle={() => toggle(`c${n}`)}
                label={x}
                disabled={!editable}
              />
            ))}
          </Block>

          {s.doneOn && (s.feel || s.notes) ? (
            <section className="grid gap-1.5 border-t border-line pt-4">
              <b>
                {s.feel ? FEEL_LABEL[s.feel] : ""}
                {s.pain ? " · marcou dor" : ""}
              </b>
              {s.notes ? <p className="text-mute">{s.notes}</p> : null}
            </section>
          ) : null}
        </div>
      </div>

      <footer className="border-t border-line bg-bg px-4 pt-3 pb-[calc(12px+var(--safe-b))]">
        <div className="mx-auto max-w-[520px]">{foot}</div>
      </footer>

      <RestTimer
        rest={rest}
        onAdd15={() => rest && setRest({ ...rest, endsAt: rest.endsAt + 15_000 })}
        onDismiss={() => setRest(null)}
      />

      <BottomSheet
        open={sheet != null}
        onClose={() => setSheet(null)}
        title={
          sheet?.kind === "swap"
            ? "Trocar exercício"
            : (sheetSub?.name ?? sheet?.e.name.split(" (")[0] ?? "")
        }
      >
        {sheet?.kind === "find" ? (
          <FindLoadSheet
            p={sheetSub ? { ...sheet.e.p, r: repsFor(sheet.e.p.r, sheetSub) } : sheet.e.p}
            bar={
              (sheetSub ?? sheet.e).ico === "barbell"
                ? barFor(
                    getWorkoutPrefs(),
                    sheetSub?.key ?? sheet.e.id,
                    sheetSub?.name ?? sheet.e.name,
                  )
                : null
            }
            dumbbell={(sheetSub ?? sheet.e).ico === "dumbbell"}
            initial={plannedLoad(program, sheet.e, s, logs.sessions, i, tr)}
            started={setKeys(sheet.e).some((k) => s.checked[k])}
            onUse={(kg) => {
              logs.updateSession(i, { weights: withLoad(s, sheet.e, kg) });
              setSheet(null);
            }}
          />
        ) : sheet?.kind === "load" ? (
          <LoadSheet
            id={sheetSub?.key ?? sheet.e.id}
            name={sheetSub?.name ?? sheet.e.name}
            barbell={(sheetSub ?? sheet.e).ico === "barbell"}
            dumbbell={(sheetSub ?? sheet.e).ico === "dumbbell"}
            initial={plannedLoad(program, sheet.e, s, logs.sessions, i, tr)}
          />
        ) : sheet?.kind === "art" ? (
          <div className="grid gap-3">
            <ExerciseArt name={sheetSub?.name ?? sheet.e.name} />
            {sheet.e.cue && !sheetSub ? <p className="text-sm text-ink-2">{sheet.e.cue}</p> : null}
          </div>
        ) : sheet ? (
          <SubstituteSheet
            original={sheet.e.name.split(" (")[0]}
            current={sheetSub}
            options={alternativesFor(
              sheet.e,
              exs.map((x) => x.name),
            )}
            later={swapTargets(program, logs.sessions, i, "block").length - 1}
            onPick={(key, scope) => {
              for (const [day, weights] of swapPatches(
                program,
                logs.sessions,
                i,
                sheet.e.id,
                key,
                scope,
              ))
                logs.updateSession(day, { weights });
              setSheet(null);
            }}
          />
        ) : null}
      </BottomSheet>
      <Celebrate party={party} setParty={setParty} />
      <BottomSheet open={recap} onClose={() => setRecap(false)} title="Treino concluído">
        {recap ? (
          <>
            <WorkoutRecapView program={program} sessions={logs.sessions} prs={logs.prs} i={i} />
            {logs.sessions[i]?.doneOn === t.today ? (
              <Link
                href="/amigos?publicar=1"
                className="press inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-card-2 font-bold"
              >
                <Icon name="cam" size={20} /> Publicar foto para os amigos
              </Link>
            ) : null}
          </>
        ) : null}
      </BottomSheet>
      <BottomSheet open={finishing} onClose={() => setFinishing(false)} title="Finalizar treino">
        {finishing ? (
          <FinishSheet
            t={t}
            i={i}
            onDone={() => {
              setFinishing(false);
              setRest(null);
              setParty(null);
              setRecap(true);
            }}
          />
        ) : null}
      </BottomSheet>
    </section>
  );
}

/** Carga de hoje no exercício: a digitada, a sugerida ou a última; null se nunca fez. */
function plannedLoad(
  program: Training["program"],
  e: PlannedExercise,
  s: SessionLog,
  sessions: Training["logs"]["sessions"],
  i: number,
  tr: ReturnType<typeof trend>,
) {
  const typed = setKeys(e)
    .map((k) => parseNumber(s.weights[loadKey(s, e.id, k)]))
    .filter((v): v is number => !!v);
  if (typed.length) return Math.max(...typed);
  return loadHint(program, sessions, s, e, i, tr).suggested;
}

/** O que fazer no primeiro treino da vida no app. Some quando ele é concluído. */
function FirstWorkoutGuide() {
  const steps = [
    ["Veja o movimento", "Toque em Ver vídeo ou Ver movimento antes de começar cada exercício."],
    [
      "Ache a sua carga",
      "Comece leve e toque em Achar minha carga. O app calcula o próximo peso para testar.",
    ],
    [
      "Anote o peso e marque a série",
      "O descanso começa a contar sozinho. No próximo treino igual, o app já sugere a carga.",
    ],
  ];
  return (
    <section className="grid gap-3" aria-label="Seu primeiro treino">
      <h3 className="text-lg">Seu primeiro treino</h3>
      <ol className="grid gap-3">
        {steps.map(([title, text], n) => (
          <li key={title} className="grid grid-cols-[28px_1fr] gap-3">
            <span className="display text-[28px] leading-none text-acc" aria-hidden="true">
              {n + 1}
            </span>
            <span className="grid gap-0.5">
              <b className="leading-tight">{title}</b>
              <span className="text-sm text-mute">{text}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-2">
      <h3 className="text-lg">{title}</h3>
      {children}
    </section>
  );
}

function Elapsed({ s, fallback }: { s: SessionLog; fallback: number }) {
  const [now, setNow] = useState(0);
  const running = !!s.startedAt && !s.doneOn;
  useEffect(() => {
    if (!running) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [running]);
  const secs = running && now ? Math.max(0, Math.floor((now - s.startedAt!) / 1000)) : 0;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-ink-2 tabular-nums">
      <Icon name="timer" size={18} />
      {running ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}` : `~${fallback}′`}
    </span>
  );
}

function ExerciseCard({
  e,
  t,
  i,
  s,
  editable,
  tr,
  toggle,
  setWeight,
  checkPr,
  checkPrReps,
  openSheet,
}: {
  e: PlannedExercise;
  t: Training;
  i: number;
  s: SessionLog;
  editable: boolean;
  tr: ReturnType<typeof trend>;
  toggle: (key: string, label?: string, sec?: number, e?: PlannedExercise) => void;
  setWeight: (key: string, value: string) => void;
  checkPr: (e: PlannedExercise, value: string) => void;
  checkPrReps: (e: PlannedExercise) => void;
  openSheet: (kind: SheetKind, e: PlannedExercise) => void;
}) {
  const sub = substituteOf(s, e.id);
  const p = sub ? { ...e.p, r: repsFor(e.p.r, sub), xl: undefined } : e.p;
  const keys = setKeys(e);
  const {
    last,
    from,
    reps: lastDid,
    suggested: sug,
  } = loadHint(t.program, t.logs.sessions, s, e, i, tr);
  const hasReps = !e.cardio && !isTimed(e.p);
  const allDone = keys.every((k) => s.checked[k]);
  const name = sub?.name ?? e.name;
  const shortName = name.split(" (")[0];
  const sec = restSeconds(e.rest);
  const ico = (sub ?? e).ico;
  // Com série marcada, trocar misturaria cargas de dois exercícios.
  const started = keys.some((k) => s.checked[k]);
  const media = mediaFor(name);
  const canFind = editable && !allDone && needsLoad(t.program, t.logs.sessions, s, e, i);
  const canLoad = editable && !e.cardio && ico !== "body" && (e.main || ico === "barbell");

  return (
    <article
      className={cx(
        "grid gap-3 border-t border-line py-5 transition-opacity",
        allDone && "opacity-60",
      )}
    >
      <div className="grid grid-cols-[64px_1fr] items-center gap-3">
        {media ? (
          <button
            onClick={() => openSheet("art", e)}
            aria-label={`Ver o movimento: ${shortName}`}
            className="press rounded-xl"
          >
            <ExerciseThumb name={name} group={e.g} />
          </button>
        ) : (
          <ExerciseThumb name={name} group={e.g} />
        )}
        <div>
          <h4 className="text-lg leading-tight">{name}</h4>
          <span className="text-xs font-semibold text-mute">
            {e.g} · descanso {e.rest}
          </span>
          {sub ? (
            <small className="block text-xs text-acc-2">No lugar de {e.name.split(" (")[0]}</small>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-mute [&_span]:text-base [&_span]:font-normal">
        <b className="font-bold text-ink">
          {p.s} × {p.r}, RPE {nf(p.rpe, 1)}
        </b>
        {e.cardio ? null : <span className="w-full text-sm!">{effortText(p)}</span>}
        {p.xl ? <Chip>+{p.xl} extra esquerda</Chip> : null}
        {!e.cardio ? (
          <Chip>
            {last
              ? `Anterior ${nf(last, 1)} kg${lastDid != null ? ` × ${Math.round(lastDid)}` : ""}${sug != null && sug !== last ? ` · sugerida ${nf(sug, 1)}` : ""}`
              : from
                ? `Do bloco anterior: comece com ${nf(from, 1)} kg`
                : ico === "body"
                  ? "Sem peso: só o do corpo"
                  : editable
                    ? "Primeira vez: comece leve"
                    : "Primeira vez"}
          </Chip>
        ) : null}
      </div>
      {e.cue && !sub ? <p className="text-sm text-mute">{e.cue}</p> : null}
      {media || canFind || canLoad || (editable && !started) ? (
        <div className="flex flex-wrap gap-2">
          {media ? (
            <Button
              size="sm"
              onClick={() => openSheet("art", e)}
              aria-label={`${media.video ? "Ver vídeo" : "Ver movimento"}: ${shortName}`}
            >
              <Icon name="play" size={18} /> {media.video ? "Ver vídeo" : "Ver movimento"}
            </Button>
          ) : null}
          {canFind ? (
            <Button size="sm" onClick={() => openSheet("find", e)}>
              <Icon name="scale" size={18} /> Achar minha carga
            </Button>
          ) : null}
          {canLoad ? (
            <Button size="sm" onClick={() => openSheet("load", e)}>
              <Icon name="barbell" size={18} />
              {ico === "barbell" ? "Anilhas e aquecimento" : "Aquecimento"}
            </Button>
          ) : null}
          {editable && !started ? (
            <Button size="sm" onClick={() => openSheet("swap", e)}>
              <Icon name="repeat" size={18} /> Trocar
            </Button>
          ) : null}
        </div>
      ) : null}
      <div className="grid gap-2">
        {e.cardio ? (
          <CheckRow
            checked={!!s.checked[keys[0]]}
            onToggle={() => toggle(keys[0])}
            label={`${p.r} em ritmo de conversa`}
            sub={`${effortText(p)}, RPE ${nf(p.rpe, 1)}`}
            disabled={!editable}
          />
        ) : (
          keys.map((k, n) => {
            const extra = k.includes("-x");
            const label = extra ? "Extra · esquerda" : `Série ${n + 1}`;
            return (
              <div
                key={k}
                className={cx(
                  "grid items-center gap-2",
                  hasReps
                    ? "grid-cols-[minmax(0,1fr)_92px_80px]"
                    : "grid-cols-[minmax(0,1fr)_108px]",
                )}
              >
                <CheckRow
                  checked={!!s.checked[k]}
                  onToggle={() => toggle(k, shortName, sec, e)}
                  label={label}
                  disabled={!editable}
                />
                <label className="flex h-[52px] items-center rounded-xl border border-transparent bg-card-2 px-2.5 focus-within:border-acc">
                  <input
                    inputMode="decimal"
                    aria-label={`Carga ${extra ? "série extra" : `série ${n + 1}`} ${shortName}`}
                    value={s.weights[loadKey(s, e.id, k)] ?? ""}
                    placeholder={sug != null ? nf(sug, 1) : "0"}
                    disabled={!editable}
                    onChange={(ev) =>
                      setWeight(
                        loadKey(s, e.id, k),
                        ev.target.value.replace(/[^0-9.,]/g, "").slice(0, 6),
                      )
                    }
                    onBlur={(ev) => (sub ? undefined : checkPr(e, ev.target.value))}
                    className="w-full bg-transparent px-1 text-right text-lg font-bold outline-none placeholder:font-semibold placeholder:text-dim disabled:opacity-60"
                  />
                  <span className="text-xs font-semibold text-mute">kg</span>
                </label>
                {hasReps ? (
                  <label className="flex h-[52px] items-center rounded-xl border border-transparent bg-card-2 px-2 focus-within:border-acc">
                    <input
                      inputMode="numeric"
                      aria-label={`Repetições ${extra ? "série extra" : `série ${n + 1}`} ${shortName}`}
                      value={s.weights[repsKey(s, e.id, k)] ?? ""}
                      placeholder={String(repsNumber(p))}
                      disabled={!editable}
                      onChange={(ev) =>
                        setWeight(
                          repsKey(s, e.id, k),
                          ev.target.value.replace(/\D/g, "").slice(0, 2),
                        )
                      }
                      onBlur={() => checkPrReps(e)}
                      className="w-full min-w-0 bg-transparent px-1 text-right text-lg font-bold outline-none placeholder:font-semibold placeholder:text-dim disabled:opacity-60"
                    />
                    <span className="text-xs font-semibold text-mute">reps</span>
                  </label>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </article>
  );
}

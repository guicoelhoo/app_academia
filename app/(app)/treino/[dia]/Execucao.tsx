"use client";
// Execução do treino em tela cheia. Porte de Execucao(), finishSheet() e do cronômetro do legado.
import Link from "next/link";
import { notFound, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { ExerciseArt, ExerciseThumb } from "@/components/ExerciseArt";
import { RestTimer, type Rest } from "@/components/RestTimer";
import { Celebrate, type Party } from "@/components/Celebrate";
import { WorkoutRecapView } from "@/components/Recap";
import { HowToRow, Steps, useHowTo } from "@/components/HowTo";
import { Icon } from "@/components/ui/Icon";
import { Button, CheckRow, Chip, cx } from "@/components/ui/primitives";
import { executionAlerts } from "@/domain/alerts";
import { programDow } from "@/domain/dates";
import { DOW_P, fmt, kg, nf, parseNumber } from "@/domain/format";
import {
  BLOCK_DAYS,
  codeAt,
  exerciseList,
  setReps,
  restSeconds,
  setKeys,
  weekOf,
  type PlannedExercise,
} from "@/domain/program/calendar";
import { effortText, isFirstWorkout, needsLoad, withLoad } from "@/domain/firstWorkout";
import { lightSets, lightSetsTarget, muscleGroups } from "@/domain/howTo";
import { mediaFor } from "@/domain/illustrations";
import { warmupText } from "@/domain/loads";
import { durationMin, elapsedSec, noonOf, realDay, startAfter, startDay } from "@/domain/timing";
import { loadHint, prRepsFor, prUpdateFor, progressOf, trend } from "@/domain/training";
import { canRegisterOn, pastOptions, swapOptions } from "@/domain/schedule";
import {
  alternativesFor,
  loadKey,
  repsFor,
  substituteOf,
  swapPatches,
  swapTargets,
} from "@/domain/substitutes";
import { isTimed, repsKey } from "@/domain/reps";
import {
  canAdvance,
  effortLabel,
  exerciseDone,
  nextItem,
  splitReps,
  topLoad,
  wantsLoad,
  type FlowItem,
} from "@/domain/workoutFlow";
import type { SessionLog } from "@/domain/types";
import { useTraining, type Training } from "@/store/useTraining";
import { unlockSound } from "@/lib/beep";
import { useWakeLock } from "@/lib/useWakeLock";
import { barFor, getWorkoutPrefs } from "@/lib/workoutPrefs";
import { EffortSheet } from "./EffortSheet";
import { FindLoadSheet } from "./FindLoadSheet";
import { FinishSheet } from "./FinishSheet";
import { LoadSheet } from "./LoadSheet";
import { SubstituteSheet } from "./SubstituteSheet";

/** Hora atual, só chamada em respostas a toques (nunca durante a renderização). */
const clock = () => Date.now();

const FEEL_LABEL = { easy: "Fácil", right: "Na medida", brutal: "Brutal" } as const;

type SheetKind = "load" | "find" | "swap" | "art" | "rpe" | "menu";

export function Execucao({ dia }: { dia: number }) {
  const t = useTraining();
  const em = useSearchParams().get("em");
  if (!Number.isInteger(dia) || dia < 0 || dia >= BLOCK_DAYS) notFound();
  if (!t)
    return <div className="fixed inset-0 z-40 bg-bg" aria-busy="true" aria-label="Carregando" />;
  if (!codeAt(t.program, dia)) notFound();
  // Registro de um dia passado (?em=AAAA-MM-DD). Se o dia ou o treino não servir, abre como sempre.
  const past =
    em &&
    canRegisterOn(t.program, t.start, t.today, t.schedule, em) &&
    pastOptions(t.program, t.start, t.logs.sessions, t.schedule, em).includes(dia)
      ? em
      : null;
  return <ExecucaoView t={t} i={dia} past={past} />;
}

function ExecucaoView({ t, i, past }: { t: Training; i: number; past: string | null }) {
  const router = useRouter();
  const { program, logs, today } = t;
  const when = past ?? t.dateOf(i);
  /** Dia em que o treino acontece: vale para os recordes. */
  const trainedOn = past ?? today;
  const c = codeAt(program, i)!;
  const tpl = program.templates[c];
  const wk = weekOf(i);
  const W = program.weeks[wk];
  const s: SessionLog = logs.sessions[i] ?? { checked: {}, weights: {} };
  // Feito em parte num outro dia e nunca concluído: antes de marcar mais nada, a pessoa resolve.
  const leftOpen = !past && t.leftOpen.includes(i);
  const editable = !s.doneOn && (!!past || (i === t.activeIdx && !leftOpen));
  const pr = progressOf(program, logs.sessions, i);
  const tr = editable && !past ? trend(program, logs.sessions, i) : null;
  const alerts =
    editable && !past
      ? executionAlerts({
          program,
          sessions: logs.sessions,
          i,
          sorenessToday: logs.daily[today]?.soreness,
        })
      : [];
  const first = !past && !s.doneOn && isFirstWorkout(program, logs.sessions);
  const canSwap =
    !s.doneOn &&
    swapOptions(program, logs.sessions, t.schedule, t.todayIdx >= 0, "block").includes(i);
  const activeCode = codeAt(program, t.activeIdx);
  const exs = exerciseList(program, c, wk);
  const upNext = (log: SessionLog, from: FlowItem | null) =>
    nextItem(log, exs, tpl.cooldown.length, from);

  // Item aberto na lista: só um por vez. Treino concluído ou de outro dia abre tudo fechado.
  const [open, setOpen] = useState<FlowItem | null>(() => (editable ? upNext(s, null) : null));
  // O guia não some no meio do treino: a lista pularia debaixo do dedo.
  const [guide] = useState(first && pr.setsDone === 0);
  // Item para onde a tela rola quando ele abre. Ao voltar a um treino começado, vai direto.
  const jump = useRef<{ to: FlowItem; focus: boolean; smooth: boolean } | null>(null);
  const [resumeAt] = useState(pr.setsDone > 0 ? open : null);
  useEffect(() => {
    const j = jump.current ?? (resumeAt ? { to: resumeAt, focus: false, smooth: false } : null);
    jump.current = null;
    if (!j || j.to !== open) return;
    const el = document.getElementById(`item-${j.to}`);
    const calm = !j.smooth || matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
    if (j.focus) el?.querySelector("button")?.focus({ preventScroll: true });
  }, [open, resumeAt]);

  const [rest, setRest] = useState<Rest>(null);
  const [finishing, setFinishing] = useState(false);
  const [recap, setRecap] = useState(false);
  const [party, setParty] = useState<Party>(null);
  // Exercício com a folha de carga, de troca ou da ilustração aberta.
  const [sheet, setSheet] = useState<{ kind: SheetKind; e: PlannedExercise } | null>(null);
  const [prefs] = useState(getWorkoutPrefs);
  useWakeLock(editable && !past && prefs.awake);

  // A execução cobre a tela; a página de trás não rola (no iOS ela puxava a tela junto).
  useEffect(() => {
    const el = document.documentElement;
    const prev = el.style.overflow;
    el.style.overflow = "hidden";
    return () => {
      el.style.overflow = prev;
    };
  }, []);

  /** Abre um item e fecha o outro. `auto`: foi o app que passou adiante, não um toque na linha. */
  function openItem(item: FlowItem | null, auto = false) {
    // Sair do campo antes de ele sumir: é ao sair que a carga vira recorde.
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
    jump.current = item ? { to: item, focus: auto, smooth: true } : null;
    setOpen(item);
  }

  function toggle(key: string, restLabel?: string, restSec?: number, e?: PlannedExercise) {
    const on = !s.checked[key];
    const checked = { ...s.checked };
    if (on) checked[key] = true;
    else delete checked[key];
    // No registro de outro dia, o início só existe com alguma série feita: assim, quem sair no meio
    // encontra o treino como "ficou sem concluir" naquele dia.
    const sets = exs.some((x) => setKeys(x).some((k) => checked[k]));
    const startedAt = past ? (sets ? noonOf(past) : null) : startAfter(s, checked, clock());
    logs.updateSession(i, { checked, startedAt });
    if (on && restSec && !past && prefs.sound) unlockSound();
    // Carga posta por "Achar minha carga" vira recorde quando a série é feita, não antes.
    if (on && e && !substituteOf(s, e.id)) checkPr(e, s.weights[key] ?? "");
    if (on && restSec && !past)
      setRest({ endsAt: clock() + restSec * 1000, label: restLabel ?? "" });
    if (!on) return;
    const log = { ...s, checked };
    const warmDone = key.startsWith("w") && !e && tpl.warmup.every((_, n) => checked[`w${n}`]);
    if (warmDone) openItem(upNext(log, "warm"), true);
    else if (e && canAdvance(log, e, key)) openItem(upNext(log, e.id), true);
  }

  function setWeight(key: string, value: string) {
    logs.updateSession(i, { weights: { ...s.weights, [key]: value } });
  }

  function checkPr(e: PlannedExercise, value: string) {
    const up = prUpdateFor(program, logs.prs, c, e.id, value, trainedOn, i);
    if (!up) return;
    // As repetições podem ter sido anotadas antes da carga.
    up.record = prRepsFor({ [up.key]: up.record }, s, e, trainedOn)?.record ?? up.record;
    logs.setPr(up.key, up.record);
    setParty({
      id: clock(),
      title: "Novo recorde",
      text: `${program.prs.find((p) => p.key === up.key)?.name}: ${kg(up.record.w)}`,
    });
  }

  /** Ao anotar as repetições: se a carga virou recorde hoje, o recorde guarda quantas foram. */
  function checkPrReps(e: PlannedExercise) {
    const up = prRepsFor(logs.prs, s, e, trainedOn);
    if (up) logs.setPr(up.key, up.record);
  }

  const openSheet = (kind: SheetKind, e: PlannedExercise) => setSheet({ kind, e });

  /** Séries leves que o aquecimento da ficha pede para este exercício. */
  const askedFor = (e: PlannedExercise) =>
    tpl.warmup.map(lightSets).find((l) => l?.plan && lightSetsTarget(l.name, exs)?.id === e.id)
      ?.plan ?? null;
  const how = useHowTo(muscleGroups(exs), (text) => {
    const light = lightSets(text);
    if (!light) return null;
    const e = lightSetsTarget(light.name, exs);
    const used = e && (substituteOf(s, e.id) ?? e);
    const name = used?.name.split(" (")[0] ?? light.name;
    const sub =
      e && used
        ? warmupText(
            plannedLoad(program, e, s, logs.sessions, i, tr),
            used.ico,
            barFor(getWorkoutPrefs(), "key" in used ? used.key : e.id, used.name),
            light.plan,
          )
        : "Com metade da carga de hoje, sem cansar";
    return {
      label: light.name ? `Séries leves: ${name}` : "Séries leves antes do 1º exercício",
      sub,
      title: "Séries leves",
      body: <LightSetsHelp name={name} sets={sub} />,
    };
  });

  function undo() {
    logs.updateSession(i, { doneOn: null, skipAck: false, finishedAt: null });
    setOpen(i === t.activeIdx ? upNext(s, null) : null);
  }

  /** Outro treino que já ocupa o dia (um por dia). */
  function takenBy(day: string) {
    const x = t.schedule.slotOn(day);
    return x != null && x !== i && logs.sessions[x]?.doneOn
      ? program.templates[codeAt(program, x)!].name
      : null;
  }

  /** Conclui, ou corrige, no dia em que o treino foi feito. Sem duração: o relógio não vale. */
  function doneOnDay(day: string) {
    logs.updateSession(i, { doneOn: day, finishedAt: null });
    setOpen(null);
  }

  /** Apaga o que ficou marcado do outro dia. As cargas digitadas ficam. */
  function restart() {
    const blank = { checked: {}, startedAt: null, feel: null, pain: false, skipAck: false };
    logs.updateSession(i, blank);
    if (i === t.activeIdx) setOpen(upNext({ ...s, ...blank }, null));
  }

  function makeup() {
    logs.setMakeup({ date: today, idx: i });
    setOpen(upNext(s, null));
  }

  const sheetSub = sheet ? substituteOf(s, sheet.e.id) : null;

  let foot: React.ReactNode;
  if (s.doneOn) {
    const dur = durationMin(s);
    const day = realDay(s);
    foot = (
      <div className="grid gap-3">
        {day && !takenBy(day) ? (
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-ink-2">
              Você começou este treino em {fmt(day)}. Foi nesse dia que treinou?
            </p>
            <Button size="sm" className="flex-none" onClick={() => doneOnDay(day)}>
              Passar para {fmt(day)}
            </Button>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Chip>
            <Icon name="check" size={18} className="text-acc" />
            Concluído em {fmt(s.doneOn)}
            {s.feel ? ` · ${FEEL_LABEL[s.feel]}` : ""}
            {dur ? ` · ${dur} min` : ""}
          </Chip>
          <span className="flex flex-none gap-2">
            <Button size="sm" variant="ghost" onClick={undo}>
              Desfazer
            </Button>
            <Button size="sm" onClick={() => setRecap(true)}>
              Resumo
            </Button>
          </span>
        </div>
      </div>
    );
  } else if (leftOpen) {
    const day = startDay(s)!;
    const taken = takenBy(day);
    const few = !!taken || pr.setsDone * 2 < pr.setsTotal;
    const conclude = (
      <Button
        key="conclude"
        variant={few ? "secondary" : "primary"}
        size="lg"
        block
        onClick={() => doneOnDay(day)}
      >
        Concluir em {fmt(day)}
      </Button>
    );
    const zero = (
      <Button key="zero" variant={few ? "primary" : "secondary"} size="lg" block onClick={restart}>
        Começar do zero
      </Button>
    );
    foot = (
      <div className="grid gap-2">
        <p className="text-center text-sm text-ink-2">
          Você fez {pr.setsDone} de {pr.setsTotal} séries em {fmt(day)} e não concluiu.
          {taken ? ` Esse dia já conta o ${taken}.` : ""}
        </p>
        {/* Com poucas séries, o mais provável é que a pessoa só tenha olhado o treino. */}
        {taken ? zero : few ? [zero, conclude] : [conclude, zero]}
        <p className="text-center text-sm text-mute">
          Começar do zero mantém as cargas. Se foi em outro dia, toque no dia em Treinos.
        </p>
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
    // Extra de semana que já passou não tem mais data na fila.
    const wait =
      t.schedule.dateOf(i) || when > today ? `${DOW_P[programDow(when)]}, ${fmt(when)}` : null;
    foot =
      t.schedule.trainedToday && activeCode ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-mute">
            Você já concluiu o {program.templates[activeCode].name} hoje. Este fica para{" "}
            {wait ?? "outro dia"}.
          </p>
          <Link
            href={`/treino/${t.activeIdx}`}
            replace
            className="press inline-flex min-h-11 flex-none items-center rounded-xl bg-card-2 px-4 font-bold"
          >
            Ver {program.templates[activeCode].name}
          </Link>
        </div>
      ) : (
        <p className="text-center font-semibold text-mute">
          {wait ? `Disponível ${wait}` : "A semana deste treino já passou."}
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
          {past && !s.doneOn ? (
            <p className="rounded-xl bg-acc-soft px-4 py-3 text-sm leading-relaxed text-acc-ink">
              Registrando o treino de {DOW_P[programDow(past)]}, {fmt(past)}. Marque as séries que
              você fez e anote as cargas.
            </p>
          ) : guide ? (
            <FirstWorkoutGuide />
          ) : (
            <p className="text-sm text-mute">{W.note}</p>
          )}

          <div className="grid border-b border-line">
            <Item
              id="warm"
              title="Aquecimento"
              sub={checksText(s, "w", tpl.warmup.length) ?? "5 a 8 min"}
              done={tpl.warmup.every((_, n) => s.checked[`w${n}`])}
              open={open === "warm"}
              onToggle={() => openItem(open === "warm" ? null : "warm")}
            >
              {tpl.warmup.map((x, n) => (
                <HowToRow
                  key={n}
                  {...how.row(x)}
                  checked={!!s.checked[`w${n}`]}
                  onToggle={() => toggle(`w${n}`)}
                  disabled={!editable}
                />
              ))}
            </Item>
            {exs.map((e) => (
              <ExerciseItem
                key={e.id}
                e={e}
                open={open === e.id}
                onToggle={() => openItem(open === e.id ? null : e.id)}
                next={upNext(s, e.id)}
                onNext={(item) => openItem(item, true)}
                {...{ t, i, s, editable, tr, toggle, setWeight, checkPr, checkPrReps, openSheet }}
              />
            ))}
            <Item
              id="cool"
              title="Desaquecimento"
              sub={checksText(s, "c", tpl.cooldown.length) ?? "para terminar"}
              done={tpl.cooldown.every((_, n) => s.checked[`c${n}`])}
              open={open === "cool"}
              onToggle={() => openItem(open === "cool" ? null : "cool")}
            >
              {tpl.cooldown.map((x, n) => (
                <HowToRow
                  key={n}
                  {...how.row(x)}
                  checked={!!s.checked[`c${n}`]}
                  onToggle={() => toggle(`c${n}`)}
                  disabled={!editable}
                />
              ))}
            </Item>
          </div>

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
            : sheet?.kind === "rpe"
              ? "Quanto esforço fazer"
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
            asked={askedFor(sheet.e)}
          />
        ) : sheet?.kind === "art" ? (
          <div className="grid gap-3">
            <ExerciseArt name={sheetSub?.name ?? sheet.e.name} />
            {sheet.e.cue && !sheetSub ? <p className="text-sm text-ink-2">{sheet.e.cue}</p> : null}
          </div>
        ) : sheet?.kind === "rpe" ? (
          <EffortSheet p={sheet.e.p} cardio={!!sheet.e.cardio} weighted={wantsLoad(s, sheet.e)} />
        ) : sheet?.kind === "menu" ? (
          <div className="grid gap-2">
            {canPlates(s, sheet.e) ? (
              <Button block onClick={() => openSheet("load", sheet.e)}>
                <Icon name="barbell" size={20} />
                {(sheetSub ?? sheet.e).ico === "barbell"
                  ? "Anilhas e séries leves"
                  : "Séries leves antes"}
              </Button>
            ) : null}
            {canReplace(s, sheet.e) ? (
              <Button block onClick={() => openSheet("swap", sheet.e)}>
                <Icon name="repeat" size={20} /> Trocar exercício
              </Button>
            ) : null}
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
      {how.sheet}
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
            past={past}
            onDone={() => {
              setFinishing(false);
              setOpen(null);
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

/** Anilhas e séries leves: exercício principal com peso, ou qualquer um com barra. */
function canPlates(s: SessionLog, e: PlannedExercise) {
  const ico = (substituteOf(s, e.id) ?? e).ico;
  return !e.cardio && ico !== "body" && (e.main || ico === "barbell");
}

/** O que são as séries leves antes do exercício. */
function LightSetsHelp({ name, sets }: { name: string | null; sets: string }) {
  return (
    <div className="grid gap-4">
      <p>
        {name ? <b className="block">{name}</b> : null}
        {sets}
      </p>
      <Steps
        steps={[
          "Faça o mesmo movimento do exercício, com pouco peso, para o corpo se preparar.",
          "Suba o peso aos poucos e pare bem antes de cansar.",
          "Entre elas, descanse só o tempo de trocar o peso.",
        ]}
      />
      <p className="text-sm text-mute">
        Elas não contam como séries do treino. Não precisa anotar a carga.
      </p>
    </div>
  );
}

/** Com série marcada, trocar misturaria cargas de dois exercícios. */
const canReplace = (s: SessionLog, e: PlannedExercise) => !setKeys(e).some((k) => s.checked[k]);

/** "2 de 5 feitos"; undefined antes de começar. */
function checksText(s: SessionLog, prefix: string, total: number) {
  const n = [...Array(total).keys()].filter((x) => s.checked[`${prefix}${x}`]).length;
  return n === total ? "Feito" : n ? `${n} de ${total} feitos` : undefined;
}

/** O que fazer no primeiro treino da vida no app. Fica até a pessoa sair da tela já treinando. */
function FirstWorkoutGuide() {
  const steps = [
    ["Veja o movimento", "Toque em Ver movimento antes de começar cada exercício."],
    [
      "Ache a sua carga",
      "Comece leve e toque em Achar minha carga. O app calcula o próximo peso para testar.",
    ],
    [
      "Pare antes do limite",
      "Cada exercício diz quantas repetições devem sobrar. Toque em RPE para ver a escala.",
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

/** Linha da lista do treino que abre no lugar. */
function Item({
  id,
  title,
  sub,
  aside,
  thumb,
  done,
  open,
  onToggle,
  action,
  children,
}: {
  id: FlowItem;
  title: string;
  sub: React.ReactNode;
  /** O que aparece à direita com a linha fechada. */
  aside?: string;
  thumb?: React.ReactNode;
  done: boolean;
  open: boolean;
  onToggle: () => void;
  /** Botão ao lado do nome quando aberto. */
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section id={`item-${id}`} className="scroll-mt-2 border-t border-line">
      <div className="flex items-center gap-1">
        <h3 className="min-w-0 flex-1">
          <button
            onClick={onToggle}
            aria-expanded={open}
            className="press flex min-h-[72px] w-full items-center gap-3 py-2.5 text-left"
          >
            {thumb ?? (
              <span className="grid size-12 flex-none place-items-center rounded-xl bg-card-2 text-ink-2">
                <Icon name="timer" size={22} />
              </span>
            )}
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span
                className={cx(
                  "text-lg leading-tight font-bold",
                  done && !open ? "text-mute" : "text-ink",
                )}
              >
                {title}
              </span>
              <span className="text-sm font-normal text-mute">{sub}</span>
            </span>
            {done && !open ? (
              <Icon name="check" size={22} className="flex-none text-acc" />
            ) : aside && !open ? (
              <span className="flex-none text-sm font-bold whitespace-nowrap text-ink-2">
                {aside}
              </span>
            ) : open && action ? null : (
              <Icon
                name="down"
                size={20}
                className={cx("flex-none text-mute transition-transform", open && "rotate-180")}
              />
            )}
          </button>
        </h3>
        {open ? action : null}
      </div>
      {open ? <div className="grid gap-3.5 pb-5">{children}</div> : null}
    </section>
  );
}

function Elapsed({ s, fallback }: { s: SessionLog; fallback: number }) {
  const [now, setNow] = useState(0);
  const running = elapsedSec(s, now) != null;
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
  const secs = now ? elapsedSec(s, now) : null;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-ink-2 tabular-nums">
      <Icon name="timer" size={18} />
      {secs != null
        ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`
        : `~${fallback}′`}
    </span>
  );
}

function ExerciseItem({
  e,
  t,
  i,
  s,
  editable,
  tr,
  open,
  onToggle,
  next,
  onNext,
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
  open: boolean;
  onToggle: () => void;
  /** O que vem depois deste; null se já não falta nada. */
  next: FlowItem | null;
  onNext: (item: FlowItem) => void;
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
  const allDone = exerciseDone(s, e);
  const doneSets = keys.filter((k) => s.checked[k]).length;
  const name = sub?.name ?? e.name;
  const shortName = name.split(" (")[0];
  const sec = restSeconds(e.rest);
  const ico = (sub ?? e).ico;
  const media = mediaFor(name);
  const canFind = editable && !allDone && needsLoad(t.program, t.logs.sessions, s, e, i);
  const { big, rest } = splitReps(p.r);
  const top = topLoad(s, e);
  const lastBlank = wantsLoad(s, e) && !parseNumber(s.weights[loadKey(s, e.id, keys.at(-1)!)]);

  const status = allDone
    ? `Feito${top ? `, ${nf(top, 1)} kg` : ""}`
    : doneSets
      ? `${doneSets} de ${keys.length} séries`
      : e.g;

  return (
    <Item
      id={e.id}
      title={open ? name : shortName}
      sub={
        open ? (
          <>
            {e.g}
            {sec ? `, descanso ${e.rest}` : ""}
            {sub ? (
              <span className="block text-acc-2">No lugar de {e.name.split(" (")[0]}</span>
            ) : null}
          </>
        ) : (
          status
        )
      }
      aside={e.cardio ? big : `${p.s} × ${big}`}
      thumb={<ExerciseThumb name={name} group={e.g} size={open ? "md" : "sm"} />}
      done={allDone}
      open={open}
      onToggle={onToggle}
      action={
        editable && (canPlates(s, e) || canReplace(s, e)) ? (
          <button
            onClick={() => openSheet("menu", e)}
            aria-label={`Mais opções: ${shortName}`}
            className="press -mr-2 grid size-11 flex-none place-items-center text-ink-2"
          >
            <Icon name="more" size={22} />
          </button>
        ) : null
      }
    >
      <div className="flex items-end justify-between gap-3">
        <div className="grid min-w-0 gap-1">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className={cx("display", big.length > 6 ? "text-[32px]" : "text-[44px]")}>
              {e.cardio ? big : `${p.s} × ${big}`}
            </span>
            {rest ? <span className="text-ink-2">{rest}</span> : null}
          </p>
          <p>{e.cardio ? "Em ritmo de conversa" : effortText(p)}</p>
        </div>
        <button
          onClick={() => openSheet("rpe", e)}
          aria-label={`${effortLabel(p, nf(p.rpe, 1))}. Ver o que é`}
          className="press inline-flex min-h-11 flex-none items-center gap-1.5 rounded-xl bg-card-2 px-3 text-sm font-bold whitespace-nowrap text-ink-2"
        >
          RPE {nf(p.rpe, 1)}
          <span
            aria-hidden="true"
            className="grid size-[18px] place-items-center rounded-full border border-current text-xs leading-none"
          >
            ?
          </span>
        </button>
      </div>
      {!e.cardio ? (
        <div className="flex flex-wrap gap-x-4 gap-y-0.5">
          {p.xl ? <Chip>+{p.xl} extra esquerda</Chip> : null}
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
        </div>
      ) : null}
      {e.cue && !sub ? <p className="text-sm text-mute">{e.cue}</p> : null}
      {media || canFind ? (
        <div className="flex flex-wrap gap-2">
          {media ? (
            <Button
              size="sm"
              onClick={() => openSheet("art", e)}
              aria-label={`Ver movimento: ${shortName}`}
            >
              <Icon name="play" size={18} /> Ver movimento
            </Button>
          ) : null}
          {canFind ? (
            <Button size="sm" onClick={() => openSheet("find", e)}>
              <Icon name="scale" size={18} /> Achar minha carga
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
                      placeholder={String(setReps(p, k))}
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
      {editable && hasReps ? (
        <p className="text-sm text-mute">
          {allDone && lastBlank
            ? "Anote o peso: no próximo treino igual, o app sugere a carga."
            : "Anote sempre o peso. As repetições, só quando fizer mais ou menos que a ficha."}
        </p>
      ) : null}
      {editable && allDone && next ? (
        <Button block onClick={() => onNext(next)}>
          {next === "cool" ? "Ir para o desaquecimento" : "Próximo exercício"}
        </Button>
      ) : null}
    </Item>
  );
}

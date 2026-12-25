"use client";
// Montar o treino. No primeiro acesso ele já vem pronto numa tela só: a pessoa usa assim ou abre o
// que quiser ajustar. No próximo bloco é passo a passo: modelo → dias → fichas → início.
// A progressão das 4 semanas é gerada sozinha; o servidor monta e valida de novo ao salvar.
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { ExerciseThumb } from "@/components/ExerciseArt";
import { Icon } from "@/components/ui/Icon";
import { cx } from "@/components/ui/primitives";
import { generateBase, resolve, type Plan, type PlanExercise } from "@/domain/builder/generate";
import { LIBRARY, searchLibrary, type Equip } from "@/domain/builder/library";
import { TEMPLATE, TEMPLATES, planFromTemplate, suggestTemplate } from "@/domain/builder/templates";
import { addDays, diffDays, parseISO } from "@/domain/dates";
import { bodyFor } from "@/domain/models3d";
import { FigureContext } from "@/lib/session/AccountContext";
import { planDraftSchema, type PlanDraft } from "@/domain/firstAccess";
import { DOW_P, fmt } from "@/domain/format";
import { onboardingFor, startOptions } from "@/domain/nextBlock";
import { estimateMinutes } from "@/domain/program/build";
import { MUSCLE_GROUPS, type Exercise } from "@/domain/program/schema";
import { onboardingSchema, type Onboarding } from "@/domain/targets";
import { useAccount } from "@/lib/session/useAccount";
import { todayISO } from "@/lib/today";
import { DRAFT, dropDevice, readDevice, writeDevice } from "@/offline/device";
import { startNextBlock } from "../../(app)/proximo-bloco/actions";
import { saveMyProgram } from "./actions";

type Step = "pronto" | "modelo" | "dias" | "fichas" | "inicio";
const STEPS: Step[] = ["modelo", "dias", "fichas", "inicio"];

export function BuilderPage() {
  const [account] = useAccount();
  const router = useRouter();
  // ?proximo=1: quem já tem treino monta outro para o próximo bloco.
  const nextBlock = useSearchParams().get("proximo") === "1";
  const current = account.status === "ready" ? account.program : null;
  const onboarding = useMemo(() => {
    if (account.status !== "ready") return null;
    if (nextBlock && account.program)
      return onboardingFor(account.profile.onboarding, account.program.data);
    const p = onboardingSchema.safeParse(account.profile.onboarding);
    return p.success ? p.data : null;
  }, [account, nextBlock]);

  useEffect(() => {
    // Só decide com dados do servidor: a cópia do aparelho pode ser de antes do primeiro acesso.
    if (account.status !== "ready" || !account.fresh) return;
    if (account.program && !nextBlock) router.replace("/");
    else if (!onboarding) router.replace("/bem-vindo");
  }, [account, nextBlock, onboarding, router]);

  // Ajustes do primeiro treino que ficaram pela metade neste aparelho.
  const [draft, setDraft] = useState<PlanDraft | null | undefined>(undefined);
  const uid = account.status === "ready" ? account.profile.id : null;
  useEffect(() => {
    if (!uid) return;
    let alive = true;
    void readDevice(uid, DRAFT.plan).then((v) => {
      const p = planDraftSchema.safeParse(v);
      if (alive) setDraft(p.success ? p.data : null);
    });
    return () => {
      alive = false;
    };
  }, [uid]);

  if (account.status === "error") return <p className="p-6 text-mute">{account.message}</p>;
  if (
    account.status !== "ready" ||
    (account.program && !nextBlock) ||
    !onboarding ||
    draft === undefined
  )
    return <div className="min-h-dvh bg-bg" aria-busy="true" aria-label="Carregando" />;
  return (
    <FigureContext value={bodyFor(account.profile.onboarding)}>
      <Builder
        uid={account.profile.id}
        onboarding={onboarding}
        replaces={current?.id ?? null}
        draft={current ? null : draft}
      />
    </FigureContext>
  );
}

function Builder({
  uid,
  onboarding,
  replaces,
  draft,
}: {
  uid: string;
  onboarding: Onboarding;
  /** Programa que termina quando este começa; null no primeiro treino da pessoa. */
  replaces: string | null;
  draft: PlanDraft | null;
}) {
  const { body, targets } = onboarding;
  const first = !replaces;
  const [step, setStep] = useState<Step>(first ? "pronto" : "modelo");
  const [templateId, setTemplateId] = useState(() => draft?.templateId ?? suggestTemplate(body));
  const [days, setDays] = useState(draft?.days ?? body.days);
  // Dias que a pessoa pediu; um modelo que não aceita esse número usa o mais próximo.
  const [wantDays, setWantDays] = useState(days);
  const [plan, setPlan] = useState<Plan>(
    () => draft?.plan ?? planFromTemplate(templateId, body.days, body.sessionMin, targets),
  );
  // O primeiro treino começa hoje: o bloco abre na segunda desta semana e a fila anda daqui.
  const [start, setStart] = useState(() =>
    replaces ? startOptions(todayISO())[0] : mondays(todayISO())[0],
  );
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const si = STEPS.indexOf(step);

  useEffect(() => {
    if (first && !busy) void writeDevice(uid, DRAFT.plan, { templateId, days, plan });
  }, [first, busy, uid, templateId, days, plan]);

  const daysOptions = Object.keys(TEMPLATE[templateId].patterns).map(Number);
  const applyTemplate = (id: string, d: number) => {
    const opts = Object.keys(TEMPLATE[id].patterns).map(Number);
    const near = opts.sort((a, b) => Math.abs(a - d) - Math.abs(b - d) || a - b)[0];
    setTemplateId(id);
    setDays(near);
    setPlan(planFromTemplate(id, near, body.sessionMin, targets));
  };

  const empty = plan.sessions.some((s) => !s.exercises.length);

  async function save() {
    setErr("");
    setBusy(true);
    const today = todayISO();
    const r = await (
      replaces
        ? startNextBlock({
            programId: replaces,
            startDate: start,
            today,
            choice: { kind: "plan", plan },
          })
        : saveMyProgram({ plan, startDate: start, today })
    ).catch(() => ({ ok: false as const, error: "Sem conexão. Tente de novo." }));
    if (!r.ok) {
      setBusy(false);
      return setErr(r.error);
    }
    await dropDevice(uid, DRAFT.plan);
    // Recarrega inteiro: a conta e os registros passam a ler o programa novo.
    window.location.replace("/");
  }

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-[520px] grid-rows-[auto_1fr_auto] gap-5 px-5 pt-[calc(var(--safe-t)+16px)] pb-[calc(var(--safe-b)+20px)]">
      <div className="grid gap-3">
        {first ? null : (
          <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
            {STEPS.map((s, n) => (
              <i key={s} className={cx("h-1.5 rounded-full", n <= si ? "bg-acc" : "bg-card-3")} />
            ))}
          </div>
        )}
        {first && step === "pronto" ? null : (
          <small className="text-sm font-semibold text-mute">
            {first ? "Ajustar treino" : `Montar treino · ${si + 1} de ${STEPS.length}`}
          </small>
        )}
      </div>

      <section className="grid content-start gap-5">
        {step === "pronto" ? (
          <Ready
            plan={plan}
            targets={targets}
            templateName={TEMPLATE[templateId].name}
            start={start}
            setStart={setStart}
            onEdit={setStep}
          />
        ) : null}

        {step === "modelo" ? (
          <Head title="Escolha um modelo" lead="Dá para trocar os exercícios depois.">
            <div className="grid gap-2.5" role="radiogroup">
              {[...TEMPLATES]
                .sort(
                  (a, b) =>
                    Number(b.id === suggestTemplate(body)) - Number(a.id === suggestTemplate(body)),
                )
                .map((t) => (
                  <button
                    key={t.id}
                    role="radio"
                    aria-checked={templateId === t.id}
                    onClick={() => {
                      // Tocar no modelo já escolhido não desfaz os ajustes das fichas.
                      if (t.id !== templateId) applyTemplate(t.id, wantDays);
                    }}
                    className={cx(
                      "press grid gap-1 rounded-xl border p-4 text-left",
                      templateId === t.id
                        ? "border-acc bg-acc-soft"
                        : "border-transparent bg-card-2",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <b className="text-lg">{t.name}</b>
                      {t.id === suggestTemplate(body) ? (
                        <small className="rounded-full bg-acc px-2.5 py-0.5 text-xs font-bold text-on-acc">
                          Sugerido
                        </small>
                      ) : null}
                    </span>
                    <span className="text-sm text-ink-2">{t.desc}</span>
                    <small className="text-xs text-mute">
                      {Object.keys(t.patterns).join(", ")} dias por semana · {t.tip}
                    </small>
                  </button>
                ))}
            </div>
          </Head>
        ) : null}

        {step === "dias" ? (
          <Head
            title="Quantos dias por semana?"
            lead={
              replaces
                ? `Hoje você treina ${body.days} dias.`
                : `Opções do modelo ${TEMPLATE[templateId].name}. Mudar os dias refaz as fichas.`
            }
          >
            <div className="grid grid-cols-5 gap-2" role="radiogroup">
              {daysOptions.map((d) => (
                <button
                  key={d}
                  role="radio"
                  aria-checked={days === d}
                  onClick={() => {
                    if (d === days) return;
                    setDays(d);
                    setWantDays(d);
                    setPlan(planFromTemplate(templateId, d, body.sessionMin, targets));
                  }}
                  className={cx(
                    "press h-14 rounded-xl border text-lg font-bold",
                    days === d ? "border-acc bg-acc text-on-acc" : "border-transparent bg-card-2",
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
            <ul className="grid gap-2">
              {plan.weekPattern.map((c, slot) => (
                <li
                  key={slot}
                  className="flex items-center justify-between border-t border-line py-3"
                >
                  <span className="font-semibold capitalize">{DOW_P[slot]}</span>
                  <span className={c ? "font-bold" : "text-mute"}>
                    {c ? plan.sessions.find((s) => s.code === c)?.name : "Descanso"}
                  </span>
                </li>
              ))}
            </ul>
          </Head>
        ) : null}

        {step === "fichas" ? (
          <Sessions plan={plan} setPlan={setPlan} targets={targets} sessionMin={body.sessionMin} />
        ) : null}

        {step === "inicio" ? (
          <Head
            title="Quando você começa?"
            lead="Ao salvar, o bloco atual é encerrado e fica guardado no Progresso."
          >
            <div className="grid gap-2.5" role="radiogroup">
              {startOptions(todayISO()).map((m) => (
                <StartOption
                  key={m}
                  on={start === m}
                  onPick={() => setStart(m)}
                  title={`Segunda, ${fmt(m)}`}
                  sub={
                    m === todayISO()
                      ? "Começa hoje."
                      : "Até lá o app mostra a contagem e uma lista de preparação."
                  }
                />
              ))}
            </div>
          </Head>
        ) : null}
      </section>

      <div className="grid gap-3">
        {err ? (
          <p role="alert" className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">
            {err}
          </p>
        ) : null}
        {first ? (
          <button
            onClick={() => (step === "pronto" ? save() : setStep("pronto"))}
            disabled={busy || empty}
            className="press h-14 rounded-xl bg-acc text-lg font-bold text-on-acc disabled:opacity-40"
          >
            {step !== "pronto" ? "Pronto" : busy ? "Salvando…" : "Usar este treino"}
          </button>
        ) : (
          <div className={cx("grid gap-2.5", si > 0 ? "grid-cols-2" : "grid-cols-1")}>
            {si > 0 ? (
              <button
                onClick={() => (setErr(""), setStep(STEPS[si - 1]))}
                disabled={busy}
                className="press h-14 rounded-xl border border-transparent bg-card-2 text-lg font-bold"
              >
                Voltar
              </button>
            ) : null}
            <button
              onClick={() => (step === "inicio" ? save() : setStep(STEPS[si + 1]))}
              disabled={busy || empty}
              className="press h-14 rounded-xl bg-acc text-lg font-bold text-on-acc disabled:opacity-40"
            >
              {step === "inicio" ? (busy ? "Salvando…" : "Começar bloco") : "Continuar"}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}

/** O treino montado numa tela: a semana, quando começar e atalhos para ajustar. */
function Ready({
  plan,
  targets,
  templateName,
  start,
  setStart,
  onEdit,
}: {
  plan: Plan;
  targets: Onboarding["targets"];
  templateName: string;
  start: string;
  setStart: (iso: string) => void;
  onEdit: (s: Step) => void;
}) {
  const minutes = useMemo(() => sessionMinutes(plan, targets), [plan, targets]);
  const today = todayISO();
  const [thisWeek, nextWeek] = mondays(today);
  const firstCode = plan.weekPattern.find((c) => c && c !== "EX");
  const firstName = plan.sessions.find((s) => s.code === firstCode)?.name;
  const n = plan.weekPattern.filter(Boolean).length;
  return (
    <>
      <Head
        title="Seu treino está pronto"
        lead={`${templateName}, ${n} dias por semana, montado pelas suas respostas.`}
      >
        <ul className="grid">
          {plan.weekPattern.map((c, slot) => {
            const s = c && plan.sessions.find((x) => x.code === c);
            if (!s) return null;
            return (
              <li
                key={slot}
                className="flex items-center justify-between gap-3 border-t border-line py-3"
              >
                <span className="grid">
                  <b>{s.name}</b>
                  <small className="text-xs text-mute">
                    {s.exercises.length} exercícios, ~{minutes[s.code]} min
                  </small>
                </span>
                <span className="text-mute capitalize">{DOW_P[slot]}</span>
              </li>
            );
          })}
        </ul>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ["modelo", "Modelo"],
              ["dias", "Dias"],
              ["fichas", "Exercícios"],
            ] as const
          ).map(([to, text]) => (
            <button
              key={to}
              onClick={() => onEdit(to)}
              aria-label={`Ajustar ${text.toLowerCase()}`}
              className="press min-h-11 rounded-xl bg-card-2 px-2 text-sm font-bold"
            >
              {text}
            </button>
          ))}
        </div>
      </Head>
      <div className="grid gap-3">
        <h2 className="text-lg">Quando você começa?</h2>
        <div className="grid gap-2.5" role="radiogroup" aria-label="Quando você começa?">
          <StartOption
            on={start === thisWeek}
            onPick={() => setStart(thisWeek)}
            title="Hoje"
            sub={`O primeiro é ${firstName}. Se hoje não der, ele espera o próximo dia de treino.`}
          />
          <StartOption
            on={start === nextWeek}
            onPick={() => setStart(nextWeek)}
            title={`${diffDays(today, nextWeek) === 1 ? "Amanhã" : "Segunda"}, ${fmt(nextWeek)}`}
            sub="Até lá o app mostra a contagem e uma lista de preparação."
          />
        </div>
      </div>
    </>
  );
}

function StartOption({
  on,
  onPick,
  title,
  sub,
}: {
  on: boolean;
  onPick: () => void;
  title: string;
  sub: string;
}) {
  return (
    <button
      role="radio"
      aria-checked={on}
      onClick={onPick}
      className={cx(
        "press grid gap-0.5 rounded-xl border p-4 text-left",
        on ? "border-acc bg-acc-soft" : "border-transparent bg-card-2",
      )}
    >
      <b className="text-lg">{title}</b>
      <small className="text-sm text-mute">{sub}</small>
    </button>
  );
}

/** Duração da semana mais longa de cada ficha. */
function sessionMinutes(plan: Plan, targets: Onboarding["targets"]) {
  const base = generateBase(plan, targets);
  return Object.fromEntries(
    plan.sessions.map((x) => [
      x.code,
      Math.max(...[0, 1, 2, 3].map((w) => estimateMinutes(base.templates[x.code], w))),
    ]),
  ) as Record<string, number>;
}

/** Segunda desta semana e a da próxima. */
function mondays(today: string): [string, string] {
  const dow = (parseISO(today).getDay() + 6) % 7; // segunda = 0
  const thisMon = addDays(today, -dow);
  return [thisMon, addDays(thisMon, 7)];
}

function Head({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <div className="grid gap-4">
      <div className="grid gap-1.5">
        <h1 className="text-[30px]">{title}</h1>
        {lead ? <p className="text-mute">{lead}</p> : null}
      </div>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------- fichas
function Sessions({
  plan,
  setPlan,
  targets,
  sessionMin,
}: {
  plan: Plan;
  setPlan: (p: Plan) => void;
  targets: Onboarding["targets"];
  sessionMin: number;
}) {
  const [tab, setTab] = useState(0);
  const [adding, setAdding] = useState(false);
  const s = plan.sessions[tab] ?? plan.sessions[0];
  const minutes = useMemo(() => sessionMinutes(plan, targets), [plan, targets]);

  const update = (exercises: PlanExercise[]) =>
    setPlan({
      ...plan,
      sessions: plan.sessions.map((x) => (x.code === s.code ? { ...x, exercises } : x)),
    });
  const move = (i: number, d: -1 | 1) => {
    const xs = [...s.exercises];
    const j = i + d;
    if (j < 0 || j >= xs.length) return;
    [xs[i], xs[j]] = [xs[j], xs[i]];
    update(xs);
  };

  return (
    <div className="grid gap-4">
      <div className="grid gap-1.5">
        <h1 className="text-[30px]">Ajuste as fichas</h1>
        <p className="text-mute">
          Séries e repetições da semana 1. As semanas 2 a 4 se ajustam sozinhas.
        </p>
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist">
        {plan.sessions.map((x, n) => (
          <button
            key={x.code}
            role="tab"
            aria-selected={n === tab}
            onClick={() => setTab(n)}
            className={cx(
              "press h-10 flex-none rounded-full px-4 text-sm font-bold",
              n === tab ? "bg-ink text-bg" : "border border-line-2 text-ink-2",
            )}
          >
            {x.name}
          </button>
        ))}
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <b className="text-sm">{s.title}</b>
        <small
          className={cx(
            "text-sm font-semibold",
            minutes[s.code] > sessionMin ? "text-warn" : "text-mute",
          )}
        >
          ~{minutes[s.code]} min
          {minutes[s.code] > sessionMin ? ` · acima dos ${sessionMin}` : ""}
        </small>
      </div>
      <ul className="grid gap-2">
        {s.exercises.map((e, i) => {
          const x = resolve(e);
          if (!x) return null;
          return (
            <li
              key={`${e.key ?? e.custom?.name}-${i}`}
              className="grid gap-2 border-t border-line pt-4"
            >
              <div className="flex items-start justify-between gap-2">
                <ExerciseThumb name={x.name} group={x.g} size="sm" />
                <span className="grid flex-1">
                  <b className="leading-snug">{x.name}</b>
                  <small className="text-xs text-mute">
                    {x.g}
                    {i < 2 && x.compound ? " · principal" : ""}
                    {x.uni ? " · por lado" : ""}
                  </small>
                </span>
                <span className="flex flex-none">
                  <IconBtn label="Subir" onClick={() => move(i, -1)} disabled={i === 0}>
                    <Icon name="left" size={18} className="rotate-90" />
                  </IconBtn>
                  <IconBtn
                    label="Descer"
                    onClick={() => move(i, 1)}
                    disabled={i === s.exercises.length - 1}
                  >
                    <Icon name="left" size={18} className="-rotate-90" />
                  </IconBtn>
                  <IconBtn
                    label={`Remover ${x.name}`}
                    onClick={() => update(s.exercises.filter((_, k) => k !== i))}
                  >
                    <Icon name="close" size={18} />
                  </IconBtn>
                </span>
              </div>
              {x.cardio ? (
                <label className="flex items-center gap-2 text-sm text-ink-2">
                  Minutos
                  <input
                    value={e.reps}
                    inputMode="numeric"
                    onChange={(ev) =>
                      update(
                        s.exercises.map((y, k) =>
                          k === i
                            ? { ...y, reps: ev.target.value.replace(/\D/g, "").slice(0, 3) || "1" }
                            : y,
                        ),
                      )
                    }
                    className="h-10 w-20 rounded-xl border border-transparent bg-card-2 px-3 text-center font-bold"
                  />
                </label>
              ) : (
                <div className="flex flex-wrap items-center gap-3 text-sm text-ink-2">
                  <span className="flex items-center gap-1.5">
                    Séries
                    <IconBtn
                      label="Menos uma série"
                      onClick={() =>
                        update(
                          s.exercises.map((y, k) =>
                            k === i ? { ...y, sets: Math.max(1, y.sets - 1) } : y,
                          ),
                        )
                      }
                    >
                      −
                    </IconBtn>
                    <b className="w-5 text-center text-base text-ink tabular-nums">{e.sets}</b>
                    <IconBtn
                      label="Mais uma série"
                      onClick={() =>
                        update(
                          s.exercises.map((y, k) =>
                            k === i ? { ...y, sets: Math.min(8, y.sets + 1) } : y,
                          ),
                        )
                      }
                    >
                      +
                    </IconBtn>
                  </span>
                  <label className="flex items-center gap-1.5">
                    Reps
                    <input
                      value={e.reps}
                      maxLength={12}
                      onChange={(ev) =>
                        update(
                          s.exercises.map((y, k) =>
                            k === i ? { ...y, reps: ev.target.value } : y,
                          ),
                        )
                      }
                      onBlur={(ev) =>
                        !ev.target.value.trim() &&
                        update(s.exercises.map((y, k) => (k === i ? { ...y, reps: "10" } : y)))
                      }
                      className="h-10 w-24 rounded-xl border border-transparent bg-card-2 px-3 text-center font-bold"
                      aria-label={`Repetições de ${x.name}`}
                    />
                  </label>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {s.exercises.length < 12 ? (
        <button
          onClick={() => setAdding(true)}
          className="press flex h-12 items-center justify-center gap-2 rounded-xl border border-dashed border-line-2 font-bold text-ink-2"
        >
          <Icon name="plus" size={18} /> Adicionar exercício
        </button>
      ) : (
        <p className="text-sm text-mute">Máximo de 12 exercícios por ficha.</p>
      )}
      <BottomSheet open={adding} onClose={() => setAdding(false)} title="Adicionar exercício">
        {adding ? (
          <AddExercise
            onAdd={(e) => {
              update([...s.exercises, e]);
              setAdding(false);
            }}
          />
        ) : null}
      </BottomSheet>
    </div>
  );
}

function IconBtn({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="press grid size-9 place-items-center rounded-full text-ink-2 disabled:opacity-25"
    >
      {children}
    </button>
  );
}

const GROUPS = MUSCLE_GROUPS.filter((g) => LIBRARY.some((e) => e.g === g));
const EQUIPS: Equip[] = ["barra", "halter", "polia", "máquina", "peso do corpo", "cardio"];

function AddExercise({ onAdd }: { onAdd: (e: PlanExercise) => void }) {
  const [q, setQ] = useState("");
  const [g, setG] = useState<Exercise["g"] | null>(null);
  const [own, setOwn] = useState(false);
  const list = searchLibrary(q).filter((e) => !g || e.g === g);

  if (own) return <OwnExercise onAdd={onAdd} onBack={() => setOwn(false)} />;
  return (
    <div className="grid gap-3">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Buscar (ex.: supino, glúteo, polia)"
        aria-label="Buscar exercício"
        className="h-12 w-full rounded-xl border border-transparent bg-card-2 px-4 text-base outline-none focus:border-acc"
      />
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {[null, ...GROUPS].map((x) => (
          <button
            key={x ?? "todos"}
            onClick={() => setG(x)}
            className={cx(
              "press h-9 flex-none rounded-full px-3.5 text-sm font-bold",
              g === x ? "bg-ink text-bg" : "border border-line-2 text-ink-2",
            )}
          >
            {x ?? "Todos"}
          </button>
        ))}
      </div>
      <ul className="grid max-h-[45dvh] gap-1.5 overflow-y-auto">
        {list.map((e) => (
          <li key={e.key}>
            <button
              onClick={() =>
                onAdd({ key: e.key, sets: e.cardio ? 1 : 3, reps: e.cardio ? "15" : "10" })
              }
              className="press grid w-full grid-cols-[48px_1fr_auto] items-center gap-3 border-t border-line py-2.5 text-left"
            >
              <ExerciseThumb name={e.name} group={e.g} size="sm" />
              <span>
                <b className="text-sm">{e.name}</b>
                <small className="block text-xs text-mute">
                  {e.g} · {e.equip}
                </small>
              </span>
              <Icon name="plus" size={18} className="text-mute" />
            </button>
          </li>
        ))}
        {!list.length ? <li className="py-2 text-sm text-mute">Nada encontrado.</li> : null}
      </ul>
      <button onClick={() => setOwn(true)} className="press h-11 text-sm font-bold text-acc-2">
        Não achou? Criar um exercício próprio
      </button>
    </div>
  );
}

function OwnExercise({ onAdd, onBack }: { onAdd: (e: PlanExercise) => void; onBack: () => void }) {
  const [name, setName] = useState("");
  const [g, setG] = useState<Exercise["g"]>("Peito");
  const [equip, setEquip] = useState<Equip>("halter");
  const [uni, setUni] = useState(false);
  const sel = "h-12 w-full rounded-xl border border-transparent bg-card-2 px-3 text-base";
  return (
    <form
      className="grid gap-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (name.trim().length < 2) return;
        const cardio = equip === "cardio" || g === "Cardio";
        onAdd({
          custom: {
            name: name.trim().slice(0, 60),
            g: cardio ? "Cardio" : g,
            equip: cardio ? "cardio" : equip,
            uni,
          },
          sets: cardio ? 1 : 3,
          reps: cardio ? "15" : "10",
        });
      }}
    >
      <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
        Nome
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          required
          autoFocus
          className={sel}
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
          Grupo
          <select value={g} onChange={(e) => setG(e.target.value as Exercise["g"])} className={sel}>
            {MUSCLE_GROUPS.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
          Equipamento
          <select value={equip} onChange={(e) => setEquip(e.target.value as Equip)} className={sel}>
            {EQUIPS.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="flex items-center gap-3 text-sm text-ink-2">
        <input
          type="checkbox"
          checked={uni}
          onChange={(e) => setUni(e.target.checked)}
          className="size-5 accent-[var(--acc)]"
        />
        Feito um lado de cada vez
      </label>
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="press h-12 rounded-xl border border-transparent bg-card-2 font-bold"
        >
          Voltar
        </button>
        <button type="submit" className="press h-12 rounded-xl bg-acc font-bold text-on-acc">
          Adicionar
        </button>
      </div>
    </form>
  );
}

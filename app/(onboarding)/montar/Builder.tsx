"use client";
// Montar o treino: modelo → dias → fichas (exercícios, séries × reps da semana 1) → início.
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
import { addDays, parseISO } from "@/domain/dates";
import { DOW_P, fmt } from "@/domain/format";
import { onboardingFor, startOptions } from "@/domain/nextBlock";
import { estimateMinutes } from "@/domain/program/build";
import { MUSCLE_GROUPS, type Exercise } from "@/domain/program/schema";
import { onboardingSchema, type Onboarding } from "@/domain/targets";
import { useAccount } from "@/lib/session/useAccount";
import { todayISO } from "@/lib/today";
import { startNextBlock } from "../../(app)/proximo-bloco/actions";
import { saveMyProgram } from "./actions";

type Step = "modelo" | "dias" | "fichas" | "inicio";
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

  if (account.status === "error") return <p className="p-6 text-mute">{account.message}</p>;
  if (account.status !== "ready" || (account.program && !nextBlock) || !onboarding)
    return <div className="min-h-dvh bg-bg" aria-busy="true" aria-label="Carregando" />;
  return <Builder onboarding={onboarding} replaces={current?.id ?? null} />;
}

function Builder({
  onboarding,
  replaces,
}: {
  onboarding: Onboarding;
  /** Programa que termina quando este começa; null no primeiro treino da pessoa. */
  replaces: string | null;
}) {
  const { body, targets } = onboarding;
  const [step, setStep] = useState<Step>("modelo");
  const [templateId, setTemplateId] = useState(() => suggestTemplate(body));
  const [days, setDays] = useState(body.days);
  const [plan, setPlan] = useState<Plan>(() =>
    planFromTemplate(templateId, body.days, body.sessionMin, targets),
  );
  const [start, setStart] = useState(() =>
    replaces ? startOptions(todayISO())[0] : mondays(todayISO())[1],
  );
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const si = STEPS.indexOf(step);

  const daysOptions = Object.keys(TEMPLATE[templateId].patterns).map(Number);
  const applyTemplate = (id: string, d: number) => {
    const opts = Object.keys(TEMPLATE[id].patterns).map(Number);
    const near = opts.sort((a, b) => Math.abs(a - d) - Math.abs(b - d) || a - b)[0];
    setTemplateId(id);
    setDays(near);
    setPlan(planFromTemplate(id, near, body.sessionMin, targets));
  };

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
    // Recarrega inteiro: a conta e os registros passam a ler o programa novo.
    window.location.replace("/");
  }

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-[520px] grid-rows-[auto_1fr_auto] gap-5 px-5 pt-[calc(var(--safe-t)+16px)] pb-[calc(var(--safe-b)+20px)]">
      <div className="grid gap-3">
        <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
          {STEPS.map((s, n) => (
            <i key={s} className={cx("h-1.5 rounded-full", n <= si ? "bg-acc" : "bg-card-3")} />
          ))}
        </div>
        <small className="text-sm font-semibold text-mute">
          Montar treino · {si + 1} de {STEPS.length}
        </small>
      </div>

      <section className="grid content-start gap-5">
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
                    onClick={() => applyTemplate(t.id, body.days)}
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
                : `No primeiro acesso você disse ${body.days}.`
            }
          >
            <div className="grid grid-cols-5 gap-2" role="radiogroup">
              {daysOptions.map((d) => (
                <button
                  key={d}
                  role="radio"
                  aria-checked={days === d}
                  onClick={() => {
                    setDays(d);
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
            lead={
              replaces
                ? "Ao salvar, o bloco atual é encerrado e fica guardado no Progresso."
                : "O bloco tem 4 semanas e começa sempre numa segunda-feira."
            }
          >
            <div className="grid gap-2.5" role="radiogroup">
              {(replaces ? startOptions(todayISO()) : mondays(todayISO())).map((m, n) => (
                <button
                  key={m}
                  role="radio"
                  aria-checked={start === m}
                  onClick={() => setStart(m)}
                  className={cx(
                    "press grid gap-0.5 rounded-xl border p-4 text-left",
                    start === m ? "border-acc bg-acc-soft" : "border-transparent bg-card-2",
                  )}
                >
                  <b className="text-lg">
                    {replaces
                      ? "Segunda"
                      : n === 0
                        ? "Esta semana · segunda"
                        : "Próxima semana · segunda"}
                    , {fmt(m)}
                  </b>
                  <small className="text-sm text-mute">
                    {m === todayISO()
                      ? "Começa hoje."
                      : n === 0 && !replaces
                        ? "Os treinos de dias que já passaram entram na fila, a partir de hoje."
                        : "Até lá o app mostra a contagem e uma lista de preparação."}
                  </small>
                </button>
              ))}
            </div>
            <p className={cx("text-xs text-mute", replaces && "hidden")}>
              Metas do primeiro acesso: {targets.kcal.toLocaleString("pt-BR")} kcal, {targets.p} g
              de proteína e {targets.water} copos de água por dia.
            </p>
          </Head>
        ) : null}
      </section>

      <div className="grid gap-3">
        {err ? (
          <p role="alert" className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">
            {err}
          </p>
        ) : null}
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
            disabled={busy || plan.sessions.some((s) => !s.exercises.length)}
            className="press h-14 rounded-xl bg-acc text-lg font-bold text-on-acc disabled:opacity-40"
          >
            {step === "inicio"
              ? busy
                ? "Salvando…"
                : replaces
                  ? "Começar bloco"
                  : "Salvar treino"
              : "Continuar"}
          </button>
        </div>
      </div>
    </main>
  );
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
  const minutes = useMemo(() => {
    const base = generateBase(plan, targets);
    return Object.fromEntries(
      plan.sessions.map((x) => [
        x.code,
        Math.max(...[0, 1, 2, 3].map((w) => estimateMinutes(base.templates[x.code], w))),
      ]),
    ) as Record<string, number>;
  }, [plan, targets]);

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

"use client";
// Primeiro acesso: uma pergunta por tela, depois as metas sugeridas (editáveis). Também é onde
// quem entrou pelo Google aceita os termos e escolhe o @usuário (uma vez).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { cx } from "@/components/ui/primitives";
import { nf, parseNumber } from "@/domain/format";
import {
  GOALS,
  GOAL_LABEL,
  LEVELS,
  LEVEL_LABEL,
  SEXES,
  SEX_LABEL,
  bodySchema,
  onboardingSchema,
  suggestTargets,
  type Body,
  type Targets,
} from "@/domain/targets";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useAccount, type Profile } from "@/lib/session/useAccount";
import { usernameAvailable } from "../../(auth)/actions";

type Draft = Partial<Body>;
type StepId =
  | "terms"
  | "username"
  | "sex"
  | "age"
  | "height"
  | "weight"
  | "goal"
  | "level"
  | "days"
  | "session"
  | "targets";

export function OnboardingFlow() {
  const [account, patchProfile] = useAccount();
  if (account.status === "loading")
    return <div className="min-h-dvh bg-bg" aria-busy="true" aria-label="Carregando" />;
  if (account.status === "error") return <p className="p-6 text-mute">{account.message}</p>;
  return <Flow profile={account.profile} patchProfile={patchProfile} />;
}

function Flow({
  profile,
  patchProfile,
}: {
  profile: Profile;
  patchProfile: (p: Partial<Profile>) => void;
}) {
  const router = useRouter();
  const steps: StepId[] = [
    ...(profile.terms_accepted_at ? [] : (["terms"] as const)),
    ...(profile.username_chosen === false ? (["username"] as const) : []),
    "sex",
    "age",
    "height",
    "weight",
    "goal",
    "level",
    "days",
    "session",
    "targets",
  ];
  const [i, setI] = useState(0);
  const [d, setD] = useState<Draft>({
    age: 25,
    heightCm: 170,
    weightKg: 70,
    days: 4,
    sessionMin: 60,
  });
  const [terms, setTerms] = useState(false);
  const [username, setUsername] = useState(profile.username);
  const [targets, setTargets] = useState<Targets | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const step = steps[i];
  const set = (patch: Draft) => setD((x) => ({ ...x, ...patch }));

  const ready: Record<StepId, boolean> = {
    terms,
    username: /^[a-z0-9._]{3,30}$/.test(username),
    sex: !!d.sex,
    age: !!d.age,
    height: !!d.heightCm,
    weight: !!d.weightKg,
    goal: !!d.goal,
    level: !!d.level,
    days: !!d.days,
    session: !!d.sessionMin,
    targets: !!targets,
  };

  async function next() {
    setErr("");
    if (step === "username" && username !== profile.username) {
      setBusy(true);
      const free = await usernameAvailable(username).catch(() => false);
      setBusy(false);
      if (!free) return setErr("Esse usuário já existe. Escolha outro.");
    }
    if (step === "session") {
      const body = bodySchema.safeParse(d);
      if (!body.success) return setErr("Confira as respostas anteriores.");
      setTargets(suggestTargets(body.data));
    }
    if (step === "targets") return finish();
    setI(i + 1);
  }

  async function finish() {
    const parsed = onboardingSchema.safeParse({ body: d, targets });
    if (!parsed.success) return setErr("Confira as metas: algum valor está fora do normal.");
    setBusy(true);
    const db = supabaseBrowser();
    const now = new Date().toISOString();
    const patch: Record<string, unknown> = { onboarding: parsed.data, onboarded_at: now };
    if (!profile.terms_accepted_at) patch.terms_accepted_at = now;
    if (profile.username_chosen === false && username !== profile.username)
      patch.username = username;
    const { error } = await db.from("profiles").update(patch).eq("id", profile.id);
    if (error) {
      setBusy(false);
      if (/username/i.test(error.message) && steps.includes("username")) {
        setI(steps.indexOf("username"));
        return setErr("Esse usuário acabou de ser usado por outra pessoa. Escolha outro.");
      }
      return setErr("Não deu para salvar. Confira a conexão e tente de novo.");
    }
    // O peso de hoje vira o primeiro registro de peso.
    const today = now.slice(0, 10);
    await db
      .from("body_weights")
      .upsert(
        { user_id: profile.id, date: today, kg: parsed.data.body.weightKg, updated_at: now },
        { onConflict: "user_id,date" },
      );
    // A cópia da conta no aparelho passa a ter as respostas (o montador lê dela primeiro).
    patchProfile({
      onboarding: parsed.data,
      onboarded_at: now,
      ...(patch.username ? { username: String(patch.username), username_chosen: true } : {}),
      ...(patch.terms_accepted_at ? { terms_accepted_at: now } : {}),
    });
    // Sem programa ainda: o próximo passo é montar o treino (quem já tem volta ao início).
    router.replace("/montar");
  }

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-[520px] grid-rows-[auto_1fr_auto] gap-6 px-5 pt-[calc(var(--safe-t)+16px)] pb-[calc(var(--safe-b)+20px)]">
      <div className="grid gap-3">
        <div className="h-1.5 overflow-hidden rounded-full bg-card-3" aria-hidden="true">
          <i
            className="block h-full rounded-full bg-acc transition-[width] duration-300"
            style={{ width: `${((i + 1) / steps.length) * 100}%` }}
          />
        </div>
        <small className="text-sm font-semibold text-mute">
          {i + 1} de {steps.length}
        </small>
      </div>

      <section className="grid content-start gap-6">
        {step === "terms" ? (
          <Q
            title="Antes de começar"
            lead="O Brasa guarda seus treinos e dados de saúde só para você."
          >
            <label className="flex items-start gap-3 text-[15px] text-ink-2">
              <input
                type="checkbox"
                checked={terms}
                onChange={(e) => setTerms(e.target.checked)}
                className="mt-0.5 size-5 flex-none accent-[var(--acc)]"
              />
              <span>
                Li e aceito os{" "}
                <Link href="/termos" target="_blank" className="font-semibold text-acc-2 underline">
                  termos de uso
                </Link>{" "}
                e a{" "}
                <Link
                  href="/privacidade"
                  target="_blank"
                  className="font-semibold text-acc-2 underline"
                >
                  política de privacidade
                </Link>
                , inclusive o uso dos meus dados de saúde para mostrar meu progresso.
              </span>
            </label>
          </Q>
        ) : null}

        {step === "username" ? (
          <Q
            title="Escolha seu usuário"
            lead="É com ele que você entra e aparece para os amigos. Dá para escolher só agora."
          >
            <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
              Usuário
              <input
                value={username}
                onChange={(e) =>
                  setUsername(e.target.value.toLowerCase().replace(/^@/, "").replace(/\s/g, ""))
                }
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={30}
                className="h-[56px] w-full rounded-[14px] border border-line-2 bg-card px-4 text-lg text-ink outline-none focus:border-acc"
              />
            </label>
            <small className="text-[13px] text-mute">
              3 a 30 letras minúsculas, números, ponto ou _.
            </small>
          </Q>
        ) : null}

        {step === "sex" ? (
          <Q
            title="Qual seu sexo?"
            lead="Ajuda a calcular o gasto de energia e a sugerir o treino."
          >
            <Options
              options={SEXES.map((k) => [k, SEX_LABEL[k]])}
              value={d.sex}
              onPick={(sex) => set({ sex })}
            />
          </Q>
        ) : null}

        {step === "age" ? (
          <Q title="Quantos anos você tem?">
            <Stepper
              value={d.age!}
              unit="anos"
              step={1}
              min={13}
              max={100}
              onChange={(age) => set({ age })}
            />
          </Q>
        ) : null}

        {step === "height" ? (
          <Q title="Qual sua altura?">
            <Stepper
              value={d.heightCm!}
              unit="cm"
              step={1}
              min={120}
              max={230}
              onChange={(heightCm) => set({ heightCm })}
            />
          </Q>
        ) : null}

        {step === "weight" ? (
          <Q title="Qual seu peso hoje?" lead="Vira o primeiro registro do seu gráfico de peso.">
            <Stepper
              value={d.weightKg!}
              unit="kg"
              step={0.5}
              digits={1}
              min={30}
              max={250}
              onChange={(weightKg) => set({ weightKg })}
            />
          </Q>
        ) : null}

        {step === "goal" ? (
          <Q title="Qual seu objetivo agora?">
            <Options
              options={GOALS.map((k) => [k, GOAL_LABEL[k]])}
              value={d.goal}
              onPick={(goal) => set({ goal })}
            />
          </Q>
        ) : null}

        {step === "level" ? (
          <Q title="Qual sua experiência com musculação?">
            <Options
              options={LEVELS.map((k) => [k, LEVEL_LABEL[k]])}
              value={d.level}
              onPick={(level) => set({ level })}
            />
          </Q>
        ) : null}

        {step === "days" ? (
          <Q title="Quantos dias por semana você pode treinar?">
            <Options
              options={[2, 3, 4, 5, 6].map((n) => [n, `${n} dias`])}
              value={d.days}
              onPick={(days) => set({ days })}
              cols={3}
            />
          </Q>
        ) : null}

        {step === "session" ? (
          <Q title="Quanto tempo por treino?">
            <Options
              options={[30, 45, 60, 75, 90].map((n) => [n, `${n} min`])}
              value={d.sessionMin}
              onPick={(sessionMin) => set({ sessionMin })}
              cols={3}
            />
          </Q>
        ) : null}

        {step === "targets" && targets ? (
          <Q
            title="Suas metas diárias"
            lead="Um ponto de partida calculado pelas suas respostas. Ajuste se você já tem um plano de nutricionista."
          >
            <div className="grid gap-2">
              <TargetRow
                label="Calorias"
                unit="kcal"
                value={targets.kcal}
                step={50}
                onChange={(kcal) =>
                  setTargets({ ...targets, kcal, kcalMin: kcal - 75, kcalMax: kcal + 75 })
                }
              />
              <TargetRow
                label="Proteína"
                unit="g"
                value={targets.p}
                step={5}
                onChange={(p) => setTargets({ ...targets, p })}
              />
              <TargetRow
                label="Carboidrato"
                unit="g"
                value={targets.c}
                step={5}
                onChange={(c) => setTargets({ ...targets, c })}
              />
              <TargetRow
                label="Gordura"
                unit="g"
                value={targets.g}
                step={5}
                onChange={(g) => setTargets({ ...targets, g })}
              />
              <TargetRow
                label="Água"
                unit="copos de 250 ml"
                value={targets.water}
                step={1}
                onChange={(water) => setTargets({ ...targets, water })}
              />
              <TargetRow
                label="Passos"
                unit="por dia"
                value={targets.steps}
                step={500}
                onChange={(steps) => setTargets({ ...targets, steps })}
              />
            </div>
            <small className="text-[13px] text-mute">
              Estimativa pela fórmula de Mifflin-St Jeor e pelos seus dias de treino. Não substitui
              um profissional.
            </small>
          </Q>
        ) : null}
      </section>

      <div className="grid gap-3">
        {err ? (
          <p role="alert" className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">
            {err}
          </p>
        ) : null}
        <div className={cx("grid gap-2.5", i > 0 ? "grid-cols-2" : "grid-cols-1")}>
          {i > 0 ? (
            <button
              onClick={() => (setErr(""), setI(i - 1))}
              disabled={busy}
              className="press h-14 rounded-2xl border border-line-2 bg-card-2 text-[17px] font-bold"
            >
              Voltar
            </button>
          ) : null}
          <button
            onClick={next}
            disabled={!ready[step] || busy}
            className="press h-14 rounded-2xl bg-acc text-[17px] font-bold text-white disabled:opacity-40"
          >
            {step === "targets" ? (busy ? "Salvando…" : "Começar") : "Continuar"}
          </button>
        </div>
      </div>
    </main>
  );
}

function Q({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <div className="grid gap-5">
      <div className="grid gap-2">
        <h1 className="text-[32px] leading-[1.05]">{title}</h1>
        {lead ? <p className="text-mute">{lead}</p> : null}
      </div>
      {children}
    </div>
  );
}

function Options<T extends string | number>({
  options,
  value,
  onPick,
  cols = 1,
}: {
  options: [T, string][];
  value: T | undefined;
  onPick: (v: T) => void;
  cols?: 1 | 3;
}) {
  return (
    <div
      className={cx("grid gap-2.5", cols === 3 ? "grid-cols-3" : "grid-cols-1")}
      role="radiogroup"
    >
      {options.map(([v, label]) => (
        <button
          key={String(v)}
          role="radio"
          aria-checked={value === v}
          onClick={() => onPick(v)}
          className={cx(
            "press min-h-14 rounded-2xl border px-4 text-left text-[17px] font-bold",
            cols === 3 && "text-center",
            value === v ? "border-acc bg-acc text-white" : "border-line-2 bg-card",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** Número grande com − e +, e digitável. */
function Stepper({
  value,
  unit,
  step,
  min,
  max,
  digits = 0,
  onChange,
}: {
  value: number;
  unit: string;
  step: number;
  min: number;
  max: number;
  digits?: number;
  onChange: (v: number) => void;
}) {
  const [text, setText] = useState(nf(value, digits));
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  const push = (v: number) => {
    const c = clamp(v);
    onChange(c);
    setText(nf(c, digits));
  };
  const btn =
    "press grid size-14 place-items-center rounded-full border border-line-2 bg-card text-2xl font-bold";
  return (
    <div className="grid grid-cols-[56px_1fr_56px] items-center gap-3">
      <button
        className={btn}
        onClick={() => push(value - step)}
        aria-label={`Menos ${nf(step, digits)}`}
      >
        −
      </button>
      <label className="grid justify-items-center">
        <input
          value={text}
          inputMode="decimal"
          onChange={(e) => {
            setText(e.target.value);
            const n = parseNumber(e.target.value);
            if (n != null && n >= min && n <= max) onChange(n);
          }}
          onBlur={() => push(parseNumber(text) ?? value)}
          aria-label={unit}
          className="w-full bg-transparent text-center text-[56px] leading-none font-black tracking-tight tabular-nums outline-none"
        />
        <span className="font-semibold text-mute">{unit}</span>
      </label>
      <button
        className={btn}
        onClick={() => push(value + step)}
        aria-label={`Mais ${nf(step, digits)}`}
      >
        +
      </button>
    </div>
  );
}

function TargetRow({
  label,
  unit,
  value,
  step,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  step: number;
  onChange: (v: number) => void;
}) {
  const b =
    "press grid size-10 place-items-center rounded-full border border-line-2 text-lg font-bold";
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-2xl border border-line bg-card px-4 py-2.5">
      <span>
        <b className="font-bold">{label}</b>
        <small className="block text-[13px] text-mute">{unit}</small>
      </span>
      <span className="flex items-center gap-2">
        <button
          className={b}
          onClick={() => onChange(Math.max(0, value - step))}
          aria-label={`Menos ${label}`}
        >
          −
        </button>
        <b className="min-w-[64px] text-center text-lg tabular-nums">{nf(value)}</b>
        <button className={b} onClick={() => onChange(value + step)} aria-label={`Mais ${label}`}>
          +
        </button>
      </span>
    </div>
  );
}

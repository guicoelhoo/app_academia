"use client";
// Primeiro acesso: poucas perguntas, depois as metas sugeridas (editáveis). Também é onde quem
// entrou pelo Google aceita os termos e escolhe o @usuário (uma vez). As respostas ficam no
// aparelho até o fim: fechar o app no meio não perde nada.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { cx } from "@/components/ui/primitives";
import { nf } from "@/domain/format";
import {
  GOALS,
  GOAL_LABEL,
  LEVELS,
  LEVEL_LABEL,
  SEXES,
  SEX_LABEL,
  bodySchema,
  onboardingSchema,
  parseMeasures,
  suggestTargets,
  type Targets,
} from "@/domain/targets";
import { answersSchema, NO_ANSWERS, type Answers, type StepId } from "@/domain/firstAccess";
import { todayISO } from "@/lib/today";
import { DRAFT, dropDevice, readDevice, writeDevice } from "@/offline/device";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useAccount, type Profile } from "@/lib/session/useAccount";
import { usernameAvailable } from "../../(auth)/actions";

export function OnboardingFlow() {
  const [account, patchProfile] = useAccount();
  const [saved, setSaved] = useState<Answers | null>(null);
  const uid = account.status === "ready" ? account.profile.id : null;
  useEffect(() => {
    if (!uid) return;
    let alive = true;
    void readDevice(uid, DRAFT.answers).then((v) => {
      const p = answersSchema.safeParse(v);
      if (alive) setSaved(p.success ? p.data : NO_ANSWERS);
    });
    return () => {
      alive = false;
    };
  }, [uid]);
  if (account.status === "error") return <p className="p-6 text-mute">{account.message}</p>;
  if (account.status === "loading" || !saved)
    return <div className="min-h-dvh bg-bg" aria-busy="true" aria-label="Carregando" />;
  return <Flow profile={account.profile} patchProfile={patchProfile} saved={saved} />;
}

function Flow({
  profile,
  patchProfile,
  saved,
}: {
  profile: Profile;
  patchProfile: (p: Partial<Profile>) => void;
  saved: Answers;
}) {
  const router = useRouter();
  const steps: StepId[] = [
    ...(profile.terms_accepted_at ? [] : (["terms"] as const)),
    ...(profile.username_chosen === false ? (["username"] as const) : []),
    "sex",
    "measures",
    "goal",
    "level",
    "routine",
    "targets",
  ];
  const [i, setI] = useState(() => (saved.step ? Math.max(0, steps.indexOf(saved.step)) : 0));
  const [d, setD] = useState(saved.body);
  const [terms, setTerms] = useState(saved.terms);
  const [username, setUsername] = useState(saved.username ?? profile.username);
  const [targets, setTargets] = useState<Targets | null>(saved.targets);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const step = steps[i];
  const set = (patch: Answers["body"]) => {
    setErr("");
    setD((x) => ({ ...x, ...patch }));
  };

  useEffect(() => {
    if (busy) return; // ao terminar, quem salva apaga o rascunho
    const draft: Answers = { step, body: d, terms, username, targets };
    void writeDevice(profile.id, DRAFT.answers, draft);
  }, [profile.id, step, d, terms, username, targets, busy]);

  const ready: Record<StepId, boolean> = {
    terms,
    username: /^[a-z0-9._]{3,30}$/.test(username),
    sex: !!d.sex,
    measures: !!(d.age && d.heightCm && d.weightKg),
    goal: !!d.goal,
    level: !!d.level,
    routine: !!(d.days && d.sessionMin),
    targets: !!targets,
  };

  /** Respostas com as medidas digitadas já convertidas em números. */
  const answers = () => {
    const m = parseMeasures(d);
    return bodySchema.safeParse({ ...d, ...(m.ok ? m.value : {}) });
  };

  async function next() {
    setErr("");
    if (step === "username" && username !== profile.username) {
      setBusy(true);
      const free = await usernameAvailable(username).catch(() => false);
      setBusy(false);
      if (!free) return setErr("Esse usuário já existe. Escolha outro.");
    }
    if (step === "measures") {
      const m = parseMeasures(d);
      if (!m.ok) return setErr(m.error);
    }
    if (step === "routine") {
      const body = answers();
      if (!body.success) return setErr("Confira as respostas anteriores.");
      setTargets(suggestTargets(body.data));
    }
    if (step === "targets") return finish();
    setI(i + 1);
  }

  async function finish() {
    const parsed = onboardingSchema.safeParse({ body: answers().data, targets });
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
    // O peso de hoje vira o primeiro registro de peso ("hoje" no fuso da pessoa, não em UTC).
    const today = todayISO();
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
    await dropDevice(profile.id, DRAFT.answers);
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
            <label className="flex items-start gap-3 text-sm text-ink-2">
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
                className="h-[56px] w-full rounded-xl border border-transparent bg-card-2 px-4 text-lg text-ink outline-none focus:border-acc"
              />
            </label>
            <small className="text-xs text-mute">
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

        {step === "measures" ? (
          <Q
            title="Suas medidas"
            lead="Calculam suas metas. O peso vira o primeiro registro do seu gráfico."
          >
            <div className="grid">
              <Measure
                label="Idade"
                unit="anos"
                value={d.age}
                onChange={(age) => set({ age })}
                autoFocus
              />
              <Measure
                label="Altura"
                unit="cm"
                value={d.heightCm}
                onChange={(heightCm) => set({ heightCm })}
              />
              <Measure
                label="Peso hoje"
                unit="kg"
                value={d.weightKg}
                onChange={(weightKg) => set({ weightKg })}
              />
            </div>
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

        {step === "routine" ? (
          <Q title="Sua rotina de treino">
            <div className="grid gap-3">
              <h2 className="text-lg">Dias por semana</h2>
              <Options
                label="Dias por semana"
                options={[2, 3, 4, 5, 6].map((n) => [n, `${n} dias`])}
                value={d.days}
                onPick={(days) => set({ days })}
                cols={3}
              />
            </div>
            <div className="grid gap-3">
              <h2 className="text-lg">Tempo por treino</h2>
              <Options
                label="Tempo por treino"
                options={[30, 45, 60, 75, 90].map((n) => [n, `${n} min`])}
                value={d.sessionMin}
                onPick={(sessionMin) => set({ sessionMin })}
                cols={3}
              />
            </div>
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
            <small className="text-xs text-mute">
              Estimativa pela fórmula de Mifflin-St Jeor e pelos seus dias de treino. Não substitui
              um profissional.
            </small>
          </Q>
        ) : null}
      </section>

      <div className="grid gap-3">
        {err ? (
          <p role="alert" className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">
            {err}
          </p>
        ) : null}
        <div className={cx("grid gap-2.5", i > 0 ? "grid-cols-2" : "grid-cols-1")}>
          {i > 0 ? (
            <button
              onClick={() => (setErr(""), setI(i - 1))}
              disabled={busy}
              className="press h-14 rounded-xl border border-transparent bg-card-2 text-lg font-bold"
            >
              Voltar
            </button>
          ) : null}
          <button
            onClick={next}
            disabled={!ready[step] || busy}
            className="press h-14 rounded-xl bg-acc text-lg font-bold text-on-acc disabled:opacity-40"
          >
            {step === "targets" ? (busy ? "Salvando…" : "Ver meu treino") : "Continuar"}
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
        <h1 className="text-[30px]">{title}</h1>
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
  label,
}: {
  options: [T, string][];
  value: T | undefined;
  onPick: (v: T) => void;
  cols?: 1 | 3;
  label?: string;
}) {
  return (
    <div
      className={cx("grid gap-2.5", cols === 3 ? "grid-cols-3" : "grid-cols-1")}
      role="radiogroup"
      aria-label={label}
    >
      {options.map(([v, label]) => (
        <button
          key={String(v)}
          role="radio"
          aria-checked={value === v}
          onClick={() => onPick(v)}
          className={cx(
            "press min-h-14 rounded-xl border px-4 text-left text-lg font-bold",
            cols === 3 && "text-center",
            value === v ? "border-acc bg-acc text-on-acc" : "border-transparent bg-card-2",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** Uma medida por linha, vazia até a pessoa digitar: valor pronto viraria meta de outra pessoa. */
function Measure({
  label,
  unit,
  value,
  onChange,
  autoFocus,
}: {
  label: string;
  unit: string;
  value: string | undefined;
  onChange: (v: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <label className="flex items-center justify-between gap-4 border-t border-line py-4">
      <b className="text-lg">{label}</b>
      <span className="flex items-baseline gap-2">
        <input
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          inputMode="decimal"
          autoComplete="off"
          maxLength={6}
          autoFocus={autoFocus}
          aria-label={`${label}, em ${unit}`}
          className="display h-16 w-32 rounded-xl border border-transparent bg-card-2 px-3 text-center text-[40px] tabular-nums outline-none focus:border-acc"
        />
        <span className="w-10 font-semibold text-mute">{unit}</span>
      </span>
    </label>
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
    <div className="grid grid-cols-[1fr_auto] items-center gap-3 border-t border-line py-2.5">
      <span>
        <b className="font-bold">{label}</b>
        <small className="block text-xs text-mute">{unit}</small>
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

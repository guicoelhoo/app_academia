"use client";
// Botão + e as ações rápidas (porte de fabSheet/inputSheet do legado):
// iniciar o treino de hoje, recuperar um perdido, copo de água, refeição, passos, peso e vitória.
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { codeAt } from "@/domain/program/calendar";
import { fmt, nf, parseNumber } from "@/domain/format";
import { makeupOptions, swapOptions } from "@/domain/training";
import type { Training } from "@/store/useTraining";
import { BottomSheet } from "./BottomSheet";
import { Fab } from "./Fab";
import { SwapList } from "./SwapList";
import { toast } from "./Toast";
import { Icon, type IconName } from "./ui/Icon";
import { Button } from "./ui/primitives";

type Mode = null | "menu" | "steps" | "weight" | "win" | "swap";

export function QuickActions({ t }: { t: Training }) {
  const [mode, setMode] = useState<Mode>(null);
  const close = () => setMode(null);
  const titles: Record<Exclude<Mode, null>, string> = {
    menu: "Registrar",
    steps: "Passos de hoje",
    weight: "Peso de hoje",
    win: "Nova vitória",
    swap: "Fazer outro treino hoje",
  };
  return (
    <>
      <Fab label="Ações rápidas" onClick={() => setMode("menu")} />
      <BottomSheet open={mode != null} onClose={close} title={mode ? titles[mode] : ""}>
        {mode === "menu" ? <Menu t={t} go={setMode} close={close} /> : null}
        {mode === "steps" ? <StepsForm t={t} date={t.today} onDone={close} /> : null}
        {mode === "weight" ? <WeightForm t={t} onDone={close} /> : null}
        {mode === "win" ? <WinForm t={t} onDone={close} /> : null}
        {mode === "swap" ? <SwapList t={t} onPick={close} /> : null}
      </BottomSheet>
    </>
  );
}

function Action({
  icon,
  title,
  sub,
  onClick,
}: {
  icon: IconName;
  title: string;
  sub: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="press grid w-full grid-cols-[44px_1fr_auto] items-center gap-3 rounded-2xl border border-line bg-card p-2.5 text-left"
    >
      <span className="grid size-11 place-items-center rounded-[14px] bg-card-3 text-ink-2">
        <Icon name={icon} size={22} />
      </span>
      <span>
        <b className="font-bold">{title}</b>
        <small className="block text-[13px] text-mute">{sub}</small>
      </span>
      <Icon name="right" size={20} className="text-mute" />
    </button>
  );
}

function Menu({ t, go, close }: { t: Training; go: (m: Mode) => void; close: () => void }) {
  const router = useRouter();
  const { program, logs, today, todayIdx } = t;
  const c = codeAt(program, t.activeIdx);
  const s = logs.sessions[t.activeIdx];
  const missed = makeupOptions(program, logs.sessions, todayIdx, today, logs.makeup);
  const water = logs.daily[today]?.water_cups ?? 0;
  const steps = logs.daily[today]?.steps ?? 0;

  return (
    <div className="grid gap-2">
      {c && !s?.doneOn ? (
        <Action
          icon="play"
          title={`Iniciar ${program.templates[c].name}`}
          sub="Treino de hoje"
          onClick={() => {
            close();
            router.push(`/treino/${t.activeIdx}`);
          }}
        />
      ) : null}
      {!c && missed.length ? (
        <Action
          icon="play"
          title={`Recuperar ${program.templates[codeAt(program, missed[0])!].name}`}
          sub={`Ficou faltando em ${fmt(t.dateOf(missed[0]))}`}
          onClick={() => {
            logs.setMakeup({ date: today, idx: missed[0] });
            close();
            router.push(`/treino/${missed[0]}`);
          }}
        />
      ) : null}
      {swapOptions(program, logs.sessions, todayIdx, today, logs.makeup).length ? (
        <Action
          icon="dumb"
          title="Outro treino hoje"
          sub="Trocar pelo de outro dia da semana"
          onClick={() => go("swap")}
        />
      ) : null}
      <Action
        icon="drop"
        title="Copo de água"
        sub={`${water} de ${program.nutrition.water} hoje`}
        onClick={() => {
          const n = Math.min(30, water + 1);
          logs.setDaily(today, { water_cups: n });
          close();
          toast(`Água: ${n} de ${program.nutrition.water} copos`);
        }}
      />
      <Action
        icon="food"
        title="Refeição"
        sub="Marcar o que comeu"
        onClick={() => {
          close();
          router.push("/nutricao");
        }}
      />
      <Action icon="bolt" title="Passos" sub={`${nf(steps)} hoje`} onClick={() => go("steps")} />
      <Action
        icon="scale"
        title="Peso corporal"
        sub="De manhã, em jejum"
        onClick={() => go("weight")}
      />
      <Action icon="trophy" title="Vitória" sub="Coisa pequena conta" onClick={() => go("win")} />
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
      {label}
      {children}
    </label>
  );
}
const inputCls =
  "h-[52px] w-full rounded-[14px] border border-line-2 bg-card px-4 text-base text-ink outline-none focus:border-acc";

export function StepsForm({ t, date, onDone }: { t: Training; date: string; onDone: () => void }) {
  const [v, setV] = useState(String(t.logs.daily[date]?.steps ?? ""));
  return (
    <form
      className="grid gap-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        const n = parseInt(v.replace(/\D/g, ""), 10);
        if (!(n >= 0)) return;
        t.logs.setDaily(date, { steps: Math.min(n, 100000) });
        onDone();
        toast("Passos salvos.");
      }}
    >
      <Field label={`Passos (meta ${nf(t.program.nutrition.stepsGoal)})`}>
        <input
          className={inputCls}
          inputMode="numeric"
          value={v}
          onChange={(e) => setV(e.target.value)}
          placeholder="Ex.: 7500"
          required
          autoFocus
        />
      </Field>
      <p className="text-[13px] text-mute">Copie do app de saúde do celular.</p>
      <Button type="submit" variant="primary" block>
        Salvar passos
      </Button>
    </form>
  );
}

function WeightForm({ t, onDone }: { t: Training; onDone: () => void }) {
  const [v, setV] = useState("");
  const [err, setErr] = useState("");
  return (
    <form
      className="grid gap-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        const kg = parseNumber(v);
        if (!kg || kg < 30 || kg > 250) return setErr("Digite o peso em kg, ex.: 81,4");
        t.logs.setWeight(t.today, kg);
        onDone();
        toast("Peso registrado.");
      }}
    >
      <Field label="Peso (kg)">
        <input
          className={inputCls}
          inputMode="decimal"
          value={v}
          onChange={(e) => setV(e.target.value)}
          placeholder="Ex.: 81,4"
          required
          autoFocus
        />
      </Field>
      {err ? <p className="text-sm text-[#FDE68A]">{err}</p> : null}
      <Button type="submit" variant="primary" block>
        Registrar peso
      </Button>
    </form>
  );
}

function WinForm({ t, onDone }: { t: Training; onDone: () => void }) {
  const [v, setV] = useState("");
  return (
    <form
      className="grid gap-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        const text = v.trim();
        if (!text) return;
        t.logs.addWin(t.today, text);
        onDone();
        toast("Vitória registrada.");
      }}
    >
      <Field label="O que você conquistou?">
        <input
          className={inputCls}
          maxLength={280}
          value={v}
          onChange={(e) => setV(e.target.value)}
          placeholder="Ex.: não pulei a segunda"
          required
          autoFocus
        />
      </Field>
      <Button type="submit" variant="primary" block>
        Salvar vitória
      </Button>
    </form>
  );
}

"use client";
// Progresso em quatro abas: Treino (recuperação, gráfico, força, séries, recordes), Corpo (peso e medições),
// Nutrição e Histórico (conquistas, vitórias, check-ins e blocos anteriores). Porte de Progresso(), bwCard, winsCard e checkinsHist.
import Link from "next/link";
import { Fragment, useState, type ReactNode } from "react";
import { AppHeader } from "@/components/AppHeader";
import { BottomSheet } from "@/components/BottomSheet";
import { GhostWave, LineChart, MacroDonut, type Pt } from "@/components/charts";
import { MuscleFigure } from "@/components/MuscleFigure";
import { Bars, GhostBars, StatCard } from "@/components/StatCard";
import { RecoveryMap } from "@/components/RecoveryMap";
import { toast } from "@/components/Toast";
import { Icon } from "@/components/ui/Icon";
import { Button, Card, InfoRow, SectionTitle, Tabs, cx } from "@/components/ui/primitives";
import { daysSinceLast } from "@/domain/bodyScan";
import { addDays, diffDays, parseISO } from "@/domain/dates";
import { isFirstWorkout } from "@/domain/firstWorkout";
import { fmt, fmtLong, kg, nf, parseNumber } from "@/domain/format";
import {
  BLOCK_DAYS,
  codeAt,
  exerciseIndex,
  exerciseList,
  setKeys,
  weekOf,
} from "@/domain/program/calendar";
import type { WorkoutCode } from "@/domain/program/schema";
import { mealsTotals } from "@/domain/nutrition";
import { durationMin } from "@/domain/timing";
import { bestPr, doneList, sessionVolume } from "@/domain/training";
import { mealsDayOf } from "@/store/logs";
import { useTraining, type Training } from "@/store/useTraining";
import { CheckinSheet } from "../CheckinSheet";
import { BlocosAnteriores } from "./BlocosAnteriores";
import { Conquistas } from "./Conquistas";
import { Forca, SeriesPorMusculo } from "./Evolucao";

const LEN = { "7D": 7, "30D": 30, "90D": 90, "1A": 365 } as const;
type Period = keyof typeof LEN;
const PERIODS = [
  ["7D", "7 dias"],
  ["30D", "30 dias"],
  ["90D", "90 dias"],
  ["1A", "1 ano"],
] as const satisfies readonly (readonly [Period, string])[];

type Mode = "treino" | "corpo" | "nutricao" | "historico";
const MODES = [
  ["treino", "Treino"],
  ["corpo", "Corpo"],
  ["nutricao", "Nutrição"],
  ["historico", "Histórico"],
] as const satisfies readonly (readonly [Mode, string])[];

export default function Progresso() {
  const t = useTraining();
  if (!t)
    return (
      <div className="grid gap-5 pt-4" aria-busy="true" aria-label="Carregando">
        <div className="h-14 rounded-full bg-card" />
        <div className="h-56 rounded-xl bg-card" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-56 rounded-xl bg-card" />
          <div className="h-56 rounded-xl bg-card" />
        </div>
      </div>
    );
  return <ProgressoView t={t} />;
}

function ProgressoView({ t }: { t: Training }) {
  // Só roda no navegador (a tela aparece depois que a conta carrega): pode ler a URL direto.
  const [mode, setMode] = useState<Mode>(() => {
    const aba = new URLSearchParams(window.location.search).get("aba");
    return MODES.find(([m]) => m === aba)?.[0] ?? "treino";
  });
  const [tpl, setTpl] = useState<WorkoutCode | "all">(() => {
    const f = new URLSearchParams(window.location.search).get("ficha");
    return f && f in t.program.templates ? (f as WorkoutCode) : "all";
  });
  const [ex, setEx] = useState("all");
  const [per, setPer] = useState<Period>("30D");
  const [off, setOff] = useState(0);

  const L = LEN[per];
  const end = addDays(t.today, off * L);
  const st = addDays(end, -(L - 1));
  const win = {
    st,
    end,
    L,
    inW: (d: string) => d >= st && d <= end,
    X: (d: string) => diffDays(st, d),
  };
  const sameYear = parseISO(st).getFullYear() === parseISO(end).getFullYear();

  const scanDays = daysSinceLast(Object.values(t.logs.scans), t.today);
  const controls = (
    <Tabs
      label="Período"
      options={PERIODS}
      value={per}
      onChange={(k) => {
        setPer(k);
        setOff(0);
      }}
    />
  );
  const range = (
    <div className="grid grid-cols-[44px_1fr_44px] items-center text-center font-semibold text-ink-2">
      <button
        className="press grid size-11 place-items-center rounded-full"
        onClick={() => setOff(off - 1)}
        aria-label="Período anterior"
      >
        <Icon name="left" />
      </button>
      <span>
        {fmtLong(st)}
        {sameYear ? "" : ` de ${parseISO(st).getFullYear()}`} — {fmtLong(end)} de{" "}
        {parseISO(end).getFullYear()}
      </span>
      <button
        className="press grid size-11 place-items-center rounded-full disabled:opacity-25"
        onClick={() => setOff(Math.min(0, off + 1))}
        disabled={off >= 0}
        aria-label="Próximo período"
      >
        <Icon name="right" />
      </button>
    </div>
  );

  return (
    <div className="grid gap-6">
      <AppHeader title="Progresso" />
      <Tabs label="Tipo de estatística" options={MODES} value={mode} onChange={setMode} />
      {mode === "treino" && isFirstWorkout(t.program, t.logs.sessions) ? (
        <NoWorkouts t={t} />
      ) : mode === "treino" ? (
        <>
          {t.todayIdx >= 0 && !t.schedule.finished ? <Recovery t={t} /> : null}
          <TreinoStats
            t={t}
            win={win}
            tpl={tpl}
            setTpl={setTpl}
            ex={ex}
            setEx={setEx}
            controls={controls}
            range={range}
          />
          <Forca t={t} />
          <SeriesPorMusculo t={t} />
          <Records t={t} />
        </>
      ) : mode === "corpo" ? (
        <>
          <BodyWeight t={t} />
          <InfoRow
            label="Bioimpedância"
            value={
              scanDays == null
                ? "registrar a primeira"
                : scanDays
                  ? `última há ${scanDays} ${scanDays === 1 ? "dia" : "dias"}`
                  : "última hoje"
            }
            href="/corpo"
          />
        </>
      ) : mode === "nutricao" ? (
        <NutriStats t={t} win={win} controls={controls} range={range} />
      ) : (
        <>
          <InfoRow
            label="Ofensiva"
            value={`${t.streak} ${t.streak === 1 ? "treino" : "treinos"} em dia`}
          />
          <Conquistas t={t} />
          <Wins t={t} />
          <Checkins t={t} />
          <BlocosAnteriores />
        </>
      )}
    </div>
  );
}

/** Antes do primeiro treino concluído não há gráfico que valha a tela. */
function NoWorkouts({ t }: { t: Training }) {
  const slot = t.activeIdx >= 0 ? t.activeIdx : t.schedule.pending[0];
  const code = slot != null ? codeAt(t.program, slot) : null;
  return (
    <section className="grid gap-6 pt-10">
      <div className="grid gap-2.5">
        <h2 className="text-[26px] leading-tight text-balance">
          Seu progresso começa no primeiro treino
        </h2>
        <p className="text-ink-2">
          Anote as cargas e veja aqui sua força, seus recordes e os músculos que mais treinou.
        </p>
      </div>
      {code ? (
        <Link
          href={`/treino/${slot}`}
          className="press inline-flex min-h-14 items-center justify-center rounded-xl bg-acc px-5 text-lg font-bold text-on-acc"
        >
          {t.activeIdx >= 0 ? "Começar" : "Ver"} {t.program.templates[code].name}
        </Link>
      ) : null}
    </section>
  );
}

function Recovery({ t }: { t: Training }) {
  const { logs, today } = t;
  const sore = logs.daily[today]?.soreness;
  return (
    <section className="grid gap-4">
      <SectionTitle title="Recuperação" aside="hoje" />
      <RecoveryMap t={t} />
      <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
        <span>
          Dor muscular hoje: <b className="text-ink">{sore ?? "–"}/10</b>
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
    </section>
  );
}

type Win = {
  st: string;
  end: string;
  L: number;
  inW: (d: string) => boolean;
  X: (d: string) => number;
};

function MainChart({
  pts,
  L,
  refLine,
  empty,
}: {
  pts: Pt[];
  L: number;
  refLine?: number;
  empty: string;
}) {
  return (
    <div className="relative h-[220px]">
      {pts.length === 1 ? (
        <>
          <GhostWave W={340} H={220} stroke={2} />
          <div className="absolute inset-0 grid place-content-center gap-1 text-center">
            <b className="display text-[40px]">{nf(pts[0].y)}</b>
            <span className="text-mute">1 registro no período: a curva aparece a partir do 2º</span>
          </div>
        </>
      ) : pts.length ? (
        <LineChart pts={pts} xMax={L - 1} fill refLine={refLine} />
      ) : (
        <>
          <GhostWave W={340} H={220} />
          <div className="absolute inset-0 grid place-items-center font-semibold text-ink-2">
            {empty}
          </div>
        </>
      )}
    </div>
  );
}

function BigNumber({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div>
      <span className="font-semibold text-ink-2">{label}</span>
      <div className="display text-[56px] tabular-nums">
        {value} <small className="text-base font-semibold text-ink-2">{unit}</small>
      </div>
    </div>
  );
}

const selectCls =
  "min-h-[52px] w-full appearance-none truncate rounded-xl bg-card-2 py-0 pr-9 pl-3.5 text-sm font-bold text-ink";

function Select({ children }: { children: ReactNode }) {
  return (
    <div className="relative">
      {children}
      <Icon
        name="down"
        size={18}
        className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-ink-2"
      />
    </div>
  );
}

function TreinoStats({
  t,
  win,
  tpl,
  setTpl,
  ex,
  setEx,
  controls,
  range,
}: {
  t: Training;
  win: Win;
  tpl: WorkoutCode | "all";
  setTpl: (v: WorkoutCode | "all") => void;
  ex: string;
  setEx: (v: string) => void;
  controls: ReactNode;
  range: ReactNode;
}) {
  const { program, logs } = t;
  const { L, st, inW, X } = win;
  const all = exerciseIndex(program);
  const exOpts = Object.values(all).filter((e) => !e.cardio && (tpl === "all" || e.code === tpl));
  const exSel = ex !== "all" && exOpts.some((e) => e.id === ex) ? ex : "all";
  const sess = doneList(program, logs.sessions).filter(
    (x) => inW(x.d) && (tpl === "all" || x.code === tpl),
  );

  const pts = sess
    .map((x) => ({
      x: X(x.d),
      y:
        exSel === "all"
          ? sessionVolume(program, logs.sessions, x.i)
          : Math.max(
              0,
              ...Object.entries(x.s.weights)
                .filter(([k]) => k.startsWith(exSel + "-"))
                .map(([, v]) => parseNumber(v) ?? 0),
            ),
    }))
    .filter((p) => p.y > 0);
  const total =
    exSel === "all"
      ? pts.reduce((a, p) => a + p.y, 0)
      : pts.length
        ? Math.max(...pts.map((p) => p.y))
        : 0;
  const days = new Set(sess.map((x) => x.d));

  // séries por grupo de dias e por músculo
  const nb = L === 7 ? 7 : L === 30 ? 15 : L === 90 ? 13 : 12;
  const bs = L / nb;
  const buckets = Array(nb).fill(0) as number[];
  let totS = 0;
  const musc: Record<string, number> = {};
  for (const x of sess) {
    const b = Math.min(nb - 1, Math.floor(X(x.d) / bs));
    for (const e of exerciseList(program, x.code, weekOf(x.i))) {
      if (exSel !== "all" && e.id !== exSel) continue;
      const n = setKeys(e).filter((k) => x.s.checked[k]).length;
      buckets[b] += n;
      totS += n;
      if (n && e.g !== "Cardio") musc[e.g] = (musc[e.g] ?? 0) + n;
    }
  }
  const mm = Math.max(1, ...Object.values(musc));
  const load = Object.fromEntries(Object.entries(musc).map(([k, v]) => [k, v / mm]));
  const topM = Object.entries(musc)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  const durs = sess
    .map((x) => ({ x: X(x.d), y: durationMin(x.s) ?? 0 }))
    .filter((p) => p.y >= 5);
  const avgD = durs.length ? Math.round(durs.reduce((a, p) => a + p.y, 0) / durs.length) : null;

  const lead = parseISO(st).getDay();
  return (
    <>
      <MainChart pts={pts} L={L} empty="Sem registros neste período" />
      <div className="grid grid-cols-2 gap-2.5">
        <Select>
          <select
            className={selectCls}
            value={tpl}
            onChange={(e) => (setTpl(e.target.value as WorkoutCode | "all"), setEx("all"))}
            aria-label="Filtrar por treino"
          >
            <option value="all">Todos os treinos</option>
            {(Object.keys(program.templates) as WorkoutCode[]).map((k) => (
              <option key={k} value={k}>
                {program.templates[k].name}
              </option>
            ))}
          </select>
        </Select>
        <Select>
          <select
            className={selectCls}
            value={exSel}
            onChange={(e) => setEx(e.target.value)}
            aria-label="Filtrar por exercício"
          >
            <option value="all">Todos os exercícios</option>
            {exOpts.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name.split(" (")[0]}
              </option>
            ))}
          </select>
        </Select>
      </div>
      <BigNumber
        label={exSel === "all" ? "Volume do período" : "Carga máxima"}
        value={total ? nf(total) : "—"}
        unit="kg"
      />
      {controls}
      {range}
      <div className="grid grid-cols-2 gap-x-6 gap-y-5">
        <StatCard title="Frequência" value={days.size} unit={days.size === 1 ? "dia" : "dias"}>
          {L <= 30 ? (
            <div className="grid h-full grid-cols-7 content-end gap-1">
              {Array.from({ length: lead }, (_, n) => (
                <i key={`x${n}`} />
              ))}
              {Array.from({ length: L }, (_, n) => (
                <i
                  key={n}
                  title={fmt(addDays(st, n))}
                  className={cx(
                    "aspect-square rounded-[5px]",
                    days.has(addDays(st, n)) ? "bg-acc" : "bg-card-3",
                  )}
                />
              ))}
            </div>
          ) : (
            <div
              className="grid h-full grid-flow-col grid-rows-7 content-end gap-0.5"
              style={{ gridTemplateColumns: `repeat(${Math.ceil((L + lead) / 7)},1fr)` }}
            >
              {Array.from({ length: lead }, (_, n) => (
                <i key={`x${n}`} />
              ))}
              {Array.from({ length: L }, (_, n) => (
                <i
                  key={n}
                  className={cx(
                    "aspect-square rounded-[2px]",
                    days.has(addDays(st, n)) ? "bg-acc" : "bg-card-3",
                  )}
                />
              ))}
            </div>
          )}
        </StatCard>
        <StatCard
          title="Duração média"
          value={avgD ?? undefined}
          unit={avgD ? "min" : undefined}
          foot={durs.length ? `${durs.length} treinos cronometrados` : "Sem registros"}
        >
          {durs.length > 1 ? (
            <LineChart pts={durs} W={160} H={110} xMax={L - 1} stroke={2.5} dot={3} />
          ) : (
            <GhostWave W={160} H={110} stroke={2.5} />
          )}
        </StatCard>
        <StatCard
          title="Séries"
          value={totS || undefined}
          foot={
            totS
              ? `por ${L === 7 ? "dia" : L === 30 ? "2 dias" : L === 90 ? "semana" : "mês"}`
              : "Sem registros"
          }
        >
          {totS ? <Bars values={buckets} /> : <GhostBars />}
        </StatCard>
        <StatCard
          title="Músculos"
          foot={topM.length ? topM.map(([k, v]) => `${k} ${v}`).join(" · ") : "Sem registros"}
        >
          <div className="flex h-[118px] justify-center gap-3" aria-hidden="true">
            <MuscleFigure groups={[]} view="front" load={load} />
            <MuscleFigure groups={[]} view="back" load={load} />
          </div>
        </StatCard>
      </div>
    </>
  );
}

function NutriStats({
  t,
  win,
  controls,
  range,
}: {
  t: Training;
  win: Win;
  controls: ReactNode;
  range: ReactNode;
}) {
  const { program, logs } = t;
  const TG = program.nutrition.targets;
  const { L, st, X } = win;
  const ds = Array.from({ length: L }, (_, n) => addDays(st, n));
  const ms = ds
    .map((d) => ({ d, m: mealsTotals(program, mealsDayOf(logs, d)) }))
    .filter((x) => x.m.any);
  const pts = ms.map((x) => ({ x: X(x.d), y: x.m.kcal }));
  const avg = (k: "kcal" | "p" | "c" | "g") =>
    ms.length ? Math.round(ms.reduce((a, x) => a + x.m[k], 0) / ms.length) : 0;
  const prot = ds.map((d) => mealsTotals(program, mealsDayOf(logs, d)).p);
  const wat = ds.map((d) => logs.daily[d]?.water_cups ?? 0);
  const anyW = wat.some(Boolean);
  const P = avg("p") * 4,
    C = avg("c") * 4,
    G = avg("g") * 9,
    tot = P + C + G;
  const agg = (arr: number[]) => {
    if (L <= 30) return arr;
    const nb = L === 90 ? 13 : 12;
    const out = Array(nb).fill(0) as number[],
      cnt = Array(nb).fill(0) as number[];
    arr.forEach((v, n) => {
      const b = Math.min(nb - 1, Math.floor(n / (L / nb)));
      out[b] += v;
      if (v) cnt[b]++;
    });
    return out.map((v, n) => (cnt[n] ? v / cnt[n] : 0));
  };
  const pB = agg(prot),
    wB = agg(wat);
  const bw = weightsOf(t);
  const last = bw[bw.length - 1];
  const bwIn = bw.filter((x) => win.inW(x.d));
  const pct = (v: number) => (tot ? `${Math.round((v / tot) * 100)}%` : "");
  const filledW = wat.filter(Boolean);

  return (
    <>
      <MainChart pts={pts} L={L} refLine={TG.kcal} empty="Sem registros neste período" />
      <BigNumber label="Média de calorias" value={ms.length ? nf(avg("kcal")) : "—"} unit="kcal" />
      {controls}
      {range}
      <div className="grid grid-cols-2 gap-x-6 gap-y-5">
        <StatCard
          title="Proteína"
          value={ms.length ? avg("p") : undefined}
          unit={ms.length ? "g/dia" : undefined}
          foot={ms.length ? `meta ${TG.p} g` : "Sem registros"}
        >
          {ms.length ? <Bars values={pB} max={TG.p} dimBelow={TG.p - 10} /> : <GhostBars />}
        </StatCard>
        <StatCard title="Macros" foot={tot ? "média do período" : "Sem registros"}>
          <div className="grid h-full content-center justify-items-center gap-3">
            <MacroDonut
              className="size-16"
              parts={[
                { value: P, color: "#FF5722" },
                { value: C, color: "#FFB199" },
                { value: G, color: "#7C2D12" },
              ]}
            />
            <div className="grid w-full grid-cols-[auto_1fr_auto] items-center gap-x-1.5 gap-y-1 text-xs font-semibold text-ink-2">
              {(
                [
                  ["Proteína", P, "#FF5722"],
                  ["Carbo", C, "#FFB199"],
                  ["Gordura", G, "#7C2D12"],
                ] as const
              ).map(([k, v, col]) => (
                <Fragment key={k}>
                  <i className="h-3.5 w-1 rounded-sm" style={{ background: col }} />
                  <span>{k}</span>
                  <span className="text-right tabular-nums">{pct(v) || "—"}</span>
                </Fragment>
              ))}
            </div>
          </div>
        </StatCard>
        <StatCard
          title="Água"
          value={anyW ? nf(filledW.reduce((a, b) => a + b, 0) / filledW.length, 1) : undefined}
          unit={anyW ? "copos" : undefined}
          foot={anyW ? `meta ${program.nutrition.water} copos` : "Sem registros"}
        >
          {anyW ? <Bars values={wB} max={program.nutrition.water} /> : <GhostBars />}
        </StatCard>
        <StatCard title="Peso" foot={`Último peso · ${fmt(last.d)}`}>
          <div className="grid h-full content-between">
            <div className="display text-[48px]">
              {nf(last.kg, 1)} <small className="text-sm text-ink-2">kg</small>
            </div>
            {bwIn.length > 1 ? (
              <div className="relative h-[50px]">
                <LineChart
                  pts={bwIn.map((x) => ({ x: X(x.d), y: x.kg }))}
                  W={160}
                  H={50}
                  xMax={L - 1}
                  stroke={2}
                  dot={2.5}
                />
              </div>
            ) : null}
          </div>
        </StatCard>
      </div>
    </>
  );
}

/** Pesos em ordem de data, começando pelo peso inicial do programa. */
function weightsOf(t: Training) {
  const a = t.program.athlete;
  const map: Record<string, number> = { [a.startWeightDate]: a.startWeight, ...t.logs.weights };
  return Object.entries(map)
    .map(([d, kg]) => ({ d, kg }))
    .sort((x, y) => x.d.localeCompare(y.d));
}

function Records({ t }: { t: Training }) {
  const [edit, setEdit] = useState<string | null>(null);
  const { program, logs } = t;
  return (
    <Card>
      <SectionTitle title="Recordes" aside="maior carga" />
      <div className="grid grid-cols-2 gap-2.5">
        {program.prs.map((p) => {
          const b = bestPr(program, logs.prs, p.key);
          return (
            <button
              key={p.key}
              onClick={() => setEdit(p.key)}
              className="press grid gap-1 border-t border-line pt-3 pb-1 text-left"
            >
              <span className="text-xs font-bold text-ink-2">{p.name}</span>
              {b ? (
                <>
                  <b className="display text-[30px]">
                    {nf(b.w, 1)} kg{b.r ? <small className="text-sm"> × {b.r}</small> : null}
                  </b>
                  <small className="text-xs font-semibold text-mute">
                    {b.note && !logs.prs[p.key] ? "ponto de partida" : `em ${fmt(b.d)}`}
                  </small>
                </>
              ) : (
                <>
                  <b className="display text-[30px] text-dim">—</b>
                  <small className="text-xs font-semibold text-mute">Sem registro</small>
                </>
              )}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-mute">
        Cargas maiores registradas no treino entram aqui sozinhas. Nada de teste de máxima sem
        alguém de olho.
      </p>
      <BottomSheet
        open={edit != null}
        onClose={() => setEdit(null)}
        title={`Atualizar recorde${edit ? " · " + program.prs.find((p) => p.key === edit)?.name : ""}`}
      >
        {edit ? <PrForm t={t} k={edit} onDone={() => setEdit(null)} /> : null}
      </BottomSheet>
    </Card>
  );
}

const inputCls =
  "h-[52px] w-full rounded-xl border border-transparent bg-card-2 px-4 text-base text-ink outline-none focus:border-acc";

function PrForm({ t, k, onDone }: { t: Training; k: string; onDone: () => void }) {
  const [w, setW] = useState("");
  const [r, setR] = useState("");
  return (
    <form
      className="grid gap-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        const kgv = parseNumber(w);
        if (!kgv) return;
        if (kgv > 999) return;
        t.logs.setPr(k, { w: kgv, r: parseInt(r, 10) || null, d: t.today });
        onDone();
        toast("Recorde atualizado.");
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
          Carga (kg)
          <input
            className={inputCls}
            inputMode="decimal"
            value={w}
            onChange={(e) => setW(e.target.value)}
            required
            autoFocus
          />
        </label>
        <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
          Repetições
          <input
            className={inputCls}
            inputMode="numeric"
            value={r}
            onChange={(e) => setR(e.target.value.replace(/\D/g, "").slice(0, 3))}
          />
        </label>
      </div>
      <Button type="submit" variant="primary" block>
        Salvar recorde
      </Button>
    </form>
  );
}

function BodyWeight({ t }: { t: Training }) {
  const [v, setV] = useState("");
  const bw = weightsOf(t);
  const first = bw[0],
    last = bw[bw.length - 1];
  const delta = last.kg - first.kg;
  return (
    <Card>
      <div className="flex items-baseline justify-between gap-2.5">
        <h2 className="text-xl">Peso corporal</h2>
        <small className="text-sm font-semibold text-mute">
          {kg(first.kg)} → <b className="text-ink">{kg(last.kg)}</b>
          {bw.length > 1 ? ` (${delta > 0 ? "+" : ""}${nf(delta, 1)})` : ""}
        </small>
      </div>
      {bw.length > 1 ? (
        <div className="relative h-[140px]">
          <LineChart
            pts={bw.map((p) => ({ x: diffDays(first.d, p.d), y: p.kg }))}
            H={140}
            xMax={Math.max(1, diffDays(first.d, last.d))}
            fill
          />
        </div>
      ) : null}
      <form
        className="flex items-center gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          const n = parseNumber(v);
          if (!n || n < 30 || n > 250) return toast("Digite o peso em kg, ex.: 81,4");
          t.logs.setWeight(t.today, n);
          setV("");
          toast("Peso registrado.");
        }}
      >
        <input
          className={cx(inputCls, "flex-1")}
          inputMode="decimal"
          value={v}
          onChange={(e) => setV(e.target.value)}
          placeholder="Peso de hoje (kg)"
          aria-label="Peso de hoje em kg"
          required
        />
        <Button type="submit" variant="primary">
          Registrar
        </Button>
      </form>
      <p className="text-xs text-mute">
        De manhã, em jejum. Olhe a média da semana. Meta: cair 0,3 a 0,5 kg por semana.
      </p>
    </Card>
  );
}

function Wins({ t }: { t: Training }) {
  const [v, setV] = useState("");
  const wins = [...t.logs.wins].reverse().slice(0, 8);
  return (
    <Card>
      <SectionTitle title="Vitórias" aside={t.logs.wins.length} />
      <form
        className="flex items-center gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!v.trim()) return;
          t.logs.addWin(t.today, v.trim());
          setV("");
          toast("Vitória registrada.");
        }}
      >
        <input
          className={cx(inputCls, "flex-1")}
          maxLength={280}
          value={v}
          onChange={(e) => setV(e.target.value)}
          placeholder="Ex.: não pulei a segunda"
          aria-label="Nova vitória"
          required
        />
        <Button type="submit" variant="primary">
          Salvar
        </Button>
      </form>
      {wins.length ? (
        <ul className="grid gap-2">
          {wins.map((w) => (
            <li key={w.id} className="grid gap-0.5 border-t border-line py-3">
              <span>{w.text}</span>
              <small className="text-xs text-mute">{fmt(w.date)}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-mute">Nenhuma ainda. Coisa pequena conta.</p>
      )}
    </Card>
  );
}

function Checkins({ t }: { t: Training }) {
  const [open, setOpen] = useState(false);
  // Sempre aqui no domingo: o Início mostra um lembrete só, e outro pode ter passado na frente.
  const i = t.todayIdx;
  const sunday = parseISO(t.today).getDay() === 0 && i >= 0 && i < BLOCK_DAYS;
  const week = Math.max(0, Math.min(3, weekOf(i)));
  const ks = Object.keys(t.logs.checkins)
    .map(Number)
    .sort((a, b) => b - a);
  return (
    <Card>
      <SectionTitle title="Check-ins semanais" aside="todo domingo" />
      {sunday ? (
        <Button className="justify-self-start" onClick={() => setOpen(true)}>
          {t.logs.checkins[week] ? "Rever o de hoje" : "Fazer o de hoje"}
        </Button>
      ) : null}
      {ks.length ? (
        ks.map((w) => {
          const c = t.logs.checkins[w];
          return (
            <div key={w} className="grid gap-1">
              <b>
                Semana {w + 1} · {fmt(c.date)}
              </b>
              {c.worked ? <p className="text-sm text-mute">Funcionou: {c.worked}</p> : null}
              {c.off ? <p className="text-sm text-mute">Pareceu errado: {c.off}</p> : null}
              {c.adjust ? <p className="text-sm text-mute">Ajustar: {c.adjust}</p> : null}
            </div>
          );
        })
      ) : (
        <p className="text-mute">
          O primeiro aparece no Início no domingo, {fmt(addDays(t.start, 6))}, com o resumo da
          semana em números.
        </p>
      )}
      <BottomSheet open={open} onClose={() => setOpen(false)} title="Check-in de domingo">
        {open ? <CheckinSheet t={t} week={week} onDone={() => setOpen(false)} /> : null}
      </BottomSheet>
    </Card>
  );
}

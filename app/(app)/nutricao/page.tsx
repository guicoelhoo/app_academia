"use client";
// Nutrição: macros do dia, refeições planejadas, outros alimentos, água e orientações.
// Porte de Nutricao(), mealSheet() e do formulário "Outro alimento" do legado.
import Link from "next/link";
import { useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { BottomSheet } from "@/components/BottomSheet";
import { MetricList, MetricRow } from "@/components/MetricRow";
import { QuickActions } from "@/components/QuickActions";
import { toast } from "@/components/Toast";
import { WeeklyCalendar } from "@/components/WeeklyCalendar";
import { FOOD_BG, WorkoutCard } from "@/components/WorkoutCard";
import { FlameIcon, Icon, type IconName } from "@/components/ui/Icon";
import { Button, Card, Chip, Fold, SectionTitle, cx } from "@/components/ui/primitives";
import { addDays, parseISO, sundayOf } from "@/domain/dates";
import { DOW, fmt, nf, parseNumber, short } from "@/domain/format";
import { mealsTotals } from "@/domain/nutrition";
import { mealsDayOf } from "@/store/logs";
import { useTraining, type Training } from "@/store/useTraining";

const FOOD_ICO: Record<string, IconName[]> = {
  cafe: ["egg", "shake", "plate"],
  almoco: ["bowl", "plate", "fish"],
  lanche: ["sand", "shake", "egg"],
  jantar: ["plate", "bowl", "egg"],
};
const icoOf = (id: string, n: number) => (FOOD_ICO[id] ?? ["plate", "bowl", "egg"])[n % 3];

export default function Nutricao() {
  const t = useTraining();
  if (!t)
    return (
      <div className="grid gap-6 pt-4" aria-busy="true" aria-label="Carregando">
        <div className="h-16 rounded-2xl bg-card" />
        <div className="h-24 rounded-2xl bg-card" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-44 rounded-card bg-card" />
          <div className="h-44 rounded-card bg-card" />
        </div>
      </div>
    );
  return <NutricaoView t={t} />;
}

function NutricaoView({ t }: { t: Training }) {
  const { program, logs, today } = t;
  const N = program.nutrition;
  const TG = N.targets;
  const [sel, setSel] = useState(today);
  const [sunday, setSunday] = useState(sundayOf(today));
  const [meal, setMeal] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const can = sel <= today;
  const day = mealsDayOf(logs, sel);
  const m = mealsTotals(program, day);
  const extras = logs.extras[sel] ?? [];
  const water = logs.daily[sel]?.water_cups ?? 0;
  const title = sel === today ? "Nutrição" : `${DOW[parseISO(sel).getDay()]}, ${fmt(sel)}`;
  const left = (v: number, goal: number, u = "") =>
    v >= goal ? "na meta" : `faltam ${nf(goal - v)}${u}`;
  const setWater = (n: number) => logs.setDaily(sel, { water_cups: Math.max(0, Math.min(30, n)) });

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
        dayInfo={(iso) => ({
          scheduled: false,
          done: mealsTotals(program, mealsDayOf(logs, iso)).any,
        })}
      />

      <MetricList label="Macros do dia">
        <MetricRow
          icon={<FlameIcon size={18} />}
          label="Calorias"
          value={m.kcal}
          max={TG.kcal}
          text={short(m.kcal)}
          sub={m.kcal >= TG.kcalMin ? "na meta" : `faltam ${nf(TG.kcal - m.kcal)}`}
        />
        <MetricRow
          icon="egg"
          label="Proteína"
          value={m.p}
          max={TG.p}
          text={nf(m.p)}
          sub={left(m.p, TG.p, " g")}
        />
        <MetricRow
          icon="bowl"
          label="Carbo"
          value={m.c}
          max={TG.c}
          text={nf(m.c)}
          sub={left(m.c, TG.c, " g")}
        />
        <MetricRow
          icon="drop"
          label="Gordura"
          value={m.g}
          max={TG.g}
          text={nf(m.g)}
          sub={left(m.g, TG.g, " g")}
        />
      </MetricList>

      <section className="grid gap-3">
        <SectionTitle title="Refeições" aside={N.kcal.replace(" por dia", "")} />
        {N.meals.length ? (
          <div className="grid grid-cols-2 gap-3">
            {N.meals.map((ml) => {
              const opt = day.planned[ml.id];
              const o = opt != null ? ml.opts[opt] : undefined;
              return (
                <WorkoutCard
                  key={ml.id}
                  title={ml.name}
                  subtitle={`${ml.time} · ${ml.opts.length} opções`}
                  icons={ml.opts.map((_, n) => icoOf(ml.id, n))}
                  thumbTone="food"
                  highlighted={!!o}
                  badge={
                    o ? (
                      <Chip accent>
                        <Icon name="check" size={14} strokeWidth={2.6} />
                        <span className="max-w-[104px] truncate">{o.n.split(",")[0]}</span>
                      </Chip>
                    ) : null
                  }
                  onOpen={() => setMeal(ml.id)}
                />
              );
            })}
          </div>
        ) : null}
        <p className="text-[13px] text-mute">{N.mealsNote}</p>
      </section>

      {extras.length ? (
        <Card>
          <SectionTitle title="Outros alimentos" aside={extras.length} size="md" />
          <ul className="grid gap-2">
            {extras.map((x) => (
              <li
                key={x.id}
                className="grid grid-cols-[1fr_auto] items-center gap-2 rounded-[14px] bg-card-2 py-1.5 pr-1.5 pl-3.5"
              >
                <span className="grid">
                  <span className="font-semibold">{x.name}</span>
                  <small className="text-xs text-mute">
                    {nf(x.kcal)} kcal · P {nf(x.p, 1)} g · C {nf(x.c, 1)} g · G {nf(x.g, 1)} g
                  </small>
                </span>
                {can ? (
                  <button
                    className="press grid size-11 place-items-center rounded-full text-mute"
                    onClick={() => logs.removeExtra(sel, x.id)}
                    aria-label={`Remover ${x.name}`}
                  >
                    <Icon name="close" size={20} />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {can ? (
        <Button block onClick={() => setAdding(true)}>
          <Icon name="plus" size={20} /> Adicionar outro alimento
        </Button>
      ) : null}

      <Card>
        <SectionTitle title="Água" aside={`meta ${N.water} copos de 250 ml`} size="md" />
        <div className="grid grid-cols-[52px_1fr_52px] items-center text-center">
          <button
            className="press grid size-[52px] place-items-center rounded-full border border-line-2 text-2xl text-ink-2 disabled:opacity-30"
            onClick={() => setWater(water - 1)}
            disabled={!can || water === 0}
            aria-label="Tirar um copo"
          >
            −
          </button>
          <b className="display text-[44px] tabular-nums">
            {water} <small className="text-base font-semibold text-ink-2">/ {N.water}</small>
          </b>
          <button
            className="press grid size-[52px] place-items-center rounded-full bg-ink text-2xl text-bg disabled:opacity-30"
            onClick={() => setWater(water + 1)}
            disabled={!can}
            aria-label="Adicionar um copo"
          >
            +
          </button>
        </div>
        <div className="grid grid-cols-6 gap-2">
          {Array.from({ length: N.water }, (_, n) => (
            <button
              key={n}
              onClick={() => setWater(water === n + 1 ? n : n + 1)}
              disabled={!can}
              aria-label={`${n + 1} ${n ? "copos" : "copo"}`}
              aria-pressed={n < water}
              className={cx(
                "press grid h-11 place-items-center rounded-[10px]",
                n < water ? "text-acc" : "text-dim",
              )}
            >
              <Icon name="drop" size={26} fill={n < water ? "currentColor" : "none"} />
            </button>
          ))}
        </div>
        {!can ? (
          <p className="text-[13px] text-mute">Dia futuro: registre no próprio dia.</p>
        ) : null}
      </Card>

      <Fold title="Antes e depois do treino">
        <p>
          <b>Antes.</b> <span className="text-mute">{N.pre}</span>
        </p>
        <p>
          <b>Depois.</b> <span className="text-mute">{N.post}</span>
        </p>
      </Fold>
      <Fold title="Sempre e raramente">
        <div className="grid grid-cols-2 gap-4">
          <Bullets title="Sempre" items={N.always} />
          <Bullets title="Raramente" items={N.rarely} />
        </div>
        <p className="text-sm text-mute">
          {N.steps[0].toUpperCase() + N.steps.slice(1)} além do treino.
        </p>
      </Fold>

      <QuickActions t={t} />

      <BottomSheet
        open={meal != null}
        onClose={() => setMeal(null)}
        title={meal ? (N.meals.find((x) => x.id === meal)?.name ?? "") : ""}
      >
        {meal ? <MealSheet t={t} d={sel} id={meal} can={can} close={() => setMeal(null)} /> : null}
      </BottomSheet>
      <BottomSheet open={adding} onClose={() => setAdding(false)} title="Outro alimento">
        {adding ? <ExtraForm t={t} d={sel} onDone={() => setAdding(false)} /> : null}
      </BottomSheet>
    </div>
  );
}

function Bullets({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="grid content-start gap-2">
      <b className="text-sm text-ink-2">{title}</b>
      <ul className="grid gap-1.5 text-[15px]">
        {items.map((x) => (
          <li
            key={x}
            className="relative pl-4 before:absolute before:top-[0.6em] before:left-0 before:size-1.5 before:rounded-full before:bg-dim"
          >
            {x}
          </li>
        ))}
      </ul>
    </div>
  );
}

function MealSheet({
  t,
  d,
  id,
  can,
  close,
}: {
  t: Training;
  d: string;
  id: string;
  can: boolean;
  close: () => void;
}) {
  const ml = t.program.nutrition.meals.find((x) => x.id === id)!;
  const cur = t.logs.meals[d]?.[id];
  return (
    <div className="grid gap-3">
      <p className="text-sm font-semibold text-mute">
        {ml.time} · {d === t.today ? "hoje" : fmt(d)}
      </p>
      {ml.opts.map((o, n) => {
        const on = cur === n;
        return (
          <div
            key={n}
            className={cx(
              "grid grid-cols-[40px_1fr] gap-3 rounded-2xl border bg-card p-3.5",
              on ? "border-acc/40" : "border-line",
            )}
          >
            <span className={cx("grid size-10 place-items-center rounded-full", FOOD_BG[n % 3])}>
              <Icon name={icoOf(id, n)} size={20} strokeWidth={2.2} />
            </span>
            <div className="grid gap-1">
              <b className="leading-snug">{o.n}</b>
              <p className="text-sm text-mute">{o.i}</p>
              <span className="text-[13px] font-semibold text-ink-2 tabular-nums">
                {nf(o.kcal)} kcal · P {nf(o.p)} g · C {nf(o.c)} g · G {nf(o.g)} g
              </span>
              {can ? (
                <Button
                  variant={on ? "primary" : "secondary"}
                  size="sm"
                  className="mt-1 justify-self-start px-4"
                  onClick={() => {
                    t.logs.setMeal(d, id, n);
                    close();
                    toast("Refeição registrada.");
                  }}
                >
                  {on ? (
                    <>
                      <Icon name="check" size={18} /> Registrada
                    </>
                  ) : (
                    "Comi esta"
                  )}
                </Button>
              ) : null}
            </div>
          </div>
        );
      })}
      {cur != null && can ? (
        <Button
          block
          onClick={() => {
            t.logs.setMeal(d, id, null);
            close();
          }}
        >
          Desmarcar refeição
        </Button>
      ) : null}
      {!can ? <p className="text-mute">Dia futuro: registre no próprio dia.</p> : null}
    </div>
  );
}

const inputCls =
  "h-[52px] w-full rounded-[14px] border border-line-2 bg-card px-4 text-base text-ink outline-none focus:border-acc";

function ExtraForm({ t, d, onDone }: { t: Training; d: string; onDone: () => void }) {
  const [v, setV] = useState({ name: "", kcal: "", p: "", c: "", g: "" });
  const field = (k: keyof typeof v, label: string, extra: object = {}) => (
    <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
      {label}
      <input
        className={inputCls}
        value={v[k]}
        onChange={(e) => setV({ ...v, [k]: e.target.value })}
        {...extra}
      />
    </label>
  );
  return (
    <form
      className="grid gap-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        const kcal = parseNumber(v.kcal);
        if (!v.name.trim() || kcal == null || kcal < 0) return;
        const num = (s: string) => Math.max(0, parseNumber(s) ?? 0);
        t.logs.addExtra(d, {
          name: v.name.trim().slice(0, 60),
          kcal: Math.round(kcal),
          p: num(v.p),
          c: num(v.c),
          g: num(v.g),
        });
        onDone();
        toast("Alimento adicionado.");
      }}
    >
      {field("name", "Nome", {
        placeholder: "Ex.: pão de queijo",
        maxLength: 60,
        required: true,
        autoFocus: true,
      })}
      <div className="grid grid-cols-2 gap-3">
        {field("kcal", "Calorias (kcal)", { inputMode: "numeric", required: true })}
        {field("p", "Proteína (g)", { inputMode: "decimal" })}
        {field("c", "Carboidrato (g)", { inputMode: "decimal" })}
        {field("g", "Gordura (g)", { inputMode: "decimal" })}
      </div>
      <Button type="submit" variant="primary" block>
        Adicionar
      </Button>
    </form>
  );
}

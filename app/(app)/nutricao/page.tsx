"use client";
// Nutrição: macros do dia, refeições planejadas, outros alimentos, água e orientações.
// Porte de Nutricao(), mealSheet() e do formulário "Outro alimento" do legado. Os atalhos (repetir o
// dia, a mesma refeição da última vez e os alimentos já usados) saem de src/domain/foods.ts.
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { BottomSheet } from "@/components/BottomSheet";
import { Bar, MetricList, MetricRow } from "@/components/MetricRow";
import { QuickActions, StepsForm } from "@/components/QuickActions";
import { toast } from "@/components/Toast";
import { WeeklyCalendar } from "@/components/WeeklyCalendar";
import { WorkoutCard } from "@/components/WorkoutCard";
import { Icon } from "@/components/ui/Icon";
import { Button, Card, Fold, SectionTitle, cx } from "@/components/ui/primitives";
import { addDays, parseISO, sundayOf } from "@/domain/dates";
import { DOW, fmt, nf, parseNumber, short } from "@/domain/format";
import {
  dayToRepeat,
  type DayToRepeat,
  type Food,
  foodKey,
  lastOption,
  searchFoods,
  usedFoods,
} from "@/domain/foods";
import { mealsTotals } from "@/domain/nutrition";
import { mealsDayOf } from "@/store/logs";
import { useTraining, type Training } from "@/store/useTraining";

export default function Nutricao() {
  const t = useTraining();
  if (!t)
    return (
      <div className="grid gap-6 pt-4" aria-busy="true" aria-label="Carregando">
        <div className="h-16 rounded-xl bg-card" />
        <div className="h-24 rounded-xl bg-card" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-44 rounded-xl bg-card" />
          <div className="h-44 rounded-xl bg-card" />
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
  const [stepsOpen, setStepsOpen] = useState(false);

  const can = sel <= today;
  const day = mealsDayOf(logs, sel);
  const m = mealsTotals(program, day);
  const extras = logs.extras[sel] ?? [];
  const water = logs.daily[sel]?.water_cups ?? 0;
  const steps = logs.daily[sel]?.steps ?? 0;
  const title = sel === today ? "Nutrição" : `${DOW[parseISO(sel).getDay()]}, ${fmt(sel)}`;
  const left = (v: number, goal: number, u = "") =>
    v >= goal ? "na meta" : `faltam ${nf(goal - v)}${u}`;
  const setWater = (n: number) => logs.setDaily(sel, { water_cups: Math.max(0, Math.min(30, n)) });

  return (
    <div className="grid gap-8">
      <AppHeader title={title} action={<QuickActions t={t} />} />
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
          label="Calorias"
          value={m.kcal}
          max={TG.kcal}
          text={short(m.kcal)}
          sub={m.kcal >= TG.kcalMin ? "na meta" : `faltam ${nf(TG.kcal - m.kcal)}`}
        />
        <MetricRow
          label="Proteína"
          value={m.p}
          max={TG.p}
          text={nf(m.p)}
          sub={left(m.p, TG.p, " g")}
        />
        <MetricRow
          label="Carbo"
          value={m.c}
          max={TG.c}
          text={nf(m.c)}
          sub={left(m.c, TG.c, " g")}
        />
        <MetricRow
          label="Gordura"
          value={m.g}
          max={TG.g}
          text={nf(m.g)}
          sub={left(m.g, TG.g, " g")}
        />
      </MetricList>

      <section className="grid gap-3">
        <SectionTitle title="Refeições" aside={N.kcal.replace(" por dia", "")} />
        {can ? <RepeatDay key={sel} t={t} d={sel} empty={!m.any} /> : null}
        {N.meals.length ? (
          <div className="grid">
            {N.meals.map((ml) => {
              const opt = day.planned[ml.id];
              const o = opt != null ? ml.opts[opt] : undefined;
              const again = o || !can ? null : lastOption(logs.meals, ml, sel);
              const usual = again == null ? undefined : ml.opts[again];
              return (
                <WorkoutCard
                  key={ml.id}
                  title={ml.name}
                  subtitle={o ? o.n : usual ? usual.n : `${ml.time}, ${ml.opts.length} opções`}
                  badge={o ? <Icon name="check" size={20} className="flex-none text-acc" /> : null}
                  action={
                    usual ? (
                      <button
                        onClick={() => {
                          logs.setMeal(sel, ml.id, again);
                          toast(`${ml.name}: registrada.`);
                        }}
                        aria-label={`Comi de novo: ${usual.n}`}
                        className="press ml-3 min-h-11 flex-none rounded-xl bg-card-2 px-3.5 text-sm font-bold"
                      >
                        De novo
                      </button>
                    ) : null
                  }
                  onOpen={() => setMeal(ml.id)}
                />
              );
            })}
          </div>
        ) : null}
        <p className="text-xs text-mute">{N.mealsNote}</p>
      </section>

      {extras.length ? (
        <Card>
          <SectionTitle title="Outros alimentos" aside={extras.length} />
          <ul className="grid gap-2">
            {extras.map((x) => (
              <li
                key={x.id}
                className="grid grid-cols-[1fr_auto] items-center gap-2 border-t border-line py-2"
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
        <SectionTitle title="Água" aside={`meta ${N.water} copos de 250 ml`} />
        <div className="grid grid-cols-[52px_1fr_52px] items-center text-center">
          <button
            className="press grid size-[52px] place-items-center rounded-full bg-card-2 text-2xl disabled:opacity-30"
            onClick={() => setWater(water - 1)}
            disabled={!can || water === 0}
            aria-label="Tirar um copo"
          >
            −
          </button>
          <b className="display text-[56px] tabular-nums">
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
        <div className="grid auto-cols-fr grid-flow-col gap-1.5">
          {Array.from({ length: N.water }, (_, n) => (
            <button
              key={n}
              onClick={() => setWater(water === n + 1 ? n : n + 1)}
              disabled={!can}
              aria-label={`${n + 1} ${n ? "copos" : "copo"}`}
              aria-pressed={n < water}
              className={cx("press grid h-11 place-items-center")}
            >
              <i
                className={cx(
                  "h-1.5 w-full rounded-full",
                  n < water ? (water >= N.water ? "bg-acc" : "bg-ink-2") : "bg-card-3",
                )}
              />
            </button>
          ))}
        </div>
        {!can ? <p className="text-xs text-mute">Dia futuro: registre no próprio dia.</p> : null}
      </Card>

      <Card>
        <SectionTitle title="Passos" aside={`meta ${nf(N.stepsGoal)}`} />
        <div className="flex items-center justify-between gap-4">
          <b className="display text-[40px] tabular-nums">{steps ? nf(steps) : "–"}</b>
          <Button onClick={() => setStepsOpen(true)} disabled={!can}>
            {steps ? "Corrigir" : "Registrar"}
          </Button>
        </div>
        <Bar value={steps} max={N.stepsGoal} />
      </Card>

      <div>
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
      </div>

      <BottomSheet open={stepsOpen} onClose={() => setStepsOpen(false)} title="Passos do dia">
        {stepsOpen ? <StepsForm t={t} date={sel} onDone={() => setStepsOpen(false)} /> : null}
      </BottomSheet>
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

/** Copia o último dia anotado quando este está vazio, e deixa desfazer por alguns segundos. */
function RepeatDay({ t, d, empty }: { t: Training; d: string; empty: boolean }) {
  const { logs, program, today } = t;
  const [copied, setCopied] = useState<{ planned: DayToRepeat["planned"]; ids: string[] } | null>(
    null,
  );
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 20_000);
    return () => clearTimeout(timer);
  }, [copied]);
  if (copied && !empty)
    return (
      <Button
        block
        onClick={() => {
          // O que a pessoa já trocou depois da cópia fica.
          for (const [slot, option] of copied.planned)
            if (logs.meals[d]?.[slot] === option) logs.setMeal(d, slot, null);
          for (const id of copied.ids) logs.removeExtra(d, id);
          setCopied(null);
        }}
      >
        Desfazer a cópia
      </Button>
    );
  const src = empty ? dayToRepeat(program, logs, d) : null;
  if (!src) return null;
  const when =
    d === today && src.date === addDays(today, -1)
      ? "ontem"
      : `${DOW[parseISO(src.date).getDay()].toLowerCase()}, ${fmt(src.date)}`;
  const count = (n: number, one: string, many: string) =>
    n ? [`${n} ${n === 1 ? one : many}`] : [];
  const what = [
    ...count(src.planned.length, "refeição", "refeições"),
    ...count(src.extras.length, "alimento", "alimentos"),
  ].join(" e ");
  return (
    <button
      onClick={() => {
        for (const [slot, option] of src.planned) logs.setMeal(d, slot, option);
        const ids = src.extras.map((f) => logs.addExtra(d, f));
        setCopied({ planned: src.planned, ids });
        toast("Dia copiado. Ajuste o que mudou.");
      }}
      className="press grid min-h-16 grid-cols-[24px_1fr] items-center gap-3 rounded-xl bg-card-2 px-4 py-3 text-left"
    >
      <Icon name="repeat" size={20} />
      <span className="grid">
        <b className="font-bold">Repetir {when}</b>
        <small className="text-xs text-mute">
          {what}, {nf(src.kcal)} kcal
        </small>
      </span>
    </button>
  );
}

function Bullets({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="grid content-start gap-2">
      <b className="text-sm text-ink-2">{title}</b>
      <ul className="grid gap-1.5 text-sm">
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
          <div key={n} className="border-t border-line pt-4">
            <div className="grid gap-1">
              <b className="leading-snug">{o.n}</b>
              <p className="text-sm text-mute">{o.i}</p>
              <span className="text-xs font-semibold text-ink-2 tabular-nums">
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
  "h-[52px] w-full rounded-xl border border-transparent bg-card-2 px-4 text-base text-ink outline-none focus:border-acc";

function ExtraForm({ t, d, onDone }: { t: Training; d: string; onDone: () => void }) {
  const [v, setV] = useState({ name: "", kcal: "", p: "", c: "", g: "" });
  // A ordem fica parada enquanto a folha está aberta: tocar num alimento não muda a lista de lugar.
  const [used] = useState(() => usedFoods(t.logs.extras, t.today));
  const typed = v.name.trim();
  const list = searchFoods(used, typed).slice(0, typed ? 5 : 8);
  const today = (t.logs.extras[d] ?? []).map((x) => foodKey(x.name));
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
        if (!typed || kcal == null || kcal < 0) return;
        const num = (s: string) => Math.max(0, parseNumber(s) ?? 0);
        t.logs.addExtra(d, {
          name: typed.slice(0, 60),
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
        placeholder: used.length ? "Buscar ou escrever um novo" : "Ex.: pão de queijo",
        maxLength: 60,
        required: true,
        autoComplete: "off",
        // Com a lista pronta, o teclado aberto só esconderia os alimentos.
        autoFocus: !used.length,
      })}
      {list.length ? (
        <ul className="grid" aria-label="Alimentos que você já usou">
          {list.map((f) => (
            <UsedFood
              key={foodKey(f.name)}
              f={f}
              times={today.filter((k) => k === foodKey(f.name)).length}
              onAdd={() => {
                t.logs.addExtra(d, f);
                toast(`${f.name}: adicionado.`);
              }}
            />
          ))}
        </ul>
      ) : null}
      {typed || !used.length ? (
        <>
          {list.length ? <b className="pt-2">Ou adicione um novo</b> : null}
          <div className="grid grid-cols-2 gap-3">
            {field("kcal", "Calorias (kcal)", { inputMode: "numeric", required: true })}
            {field("p", "Proteína (g)", { inputMode: "decimal" })}
            {field("c", "Carboidrato (g)", { inputMode: "decimal" })}
            {field("g", "Gordura (g)", { inputMode: "decimal" })}
          </div>
          <Button type="submit" variant="primary" block>
            Adicionar
          </Button>
        </>
      ) : (
        <Button variant="primary" block onClick={onDone}>
          Pronto
        </Button>
      )}
    </form>
  );
}

function UsedFood({ f, times, onAdd }: { f: Food; times: number; onAdd: () => void }) {
  return (
    <li className="border-t border-line first:border-t-0">
      <button
        type="button"
        onClick={onAdd}
        className="press grid min-h-14 w-full grid-cols-[1fr_auto_auto] items-center gap-3 py-2 text-left"
      >
        <span className="grid min-w-0">
          <span className="truncate font-semibold">{f.name}</span>
          <small className="text-xs text-mute tabular-nums">
            {nf(f.kcal)} kcal · P {nf(f.p, 1)} g · C {nf(f.c, 1)} g · G {nf(f.g, 1)} g
          </small>
        </span>
        {times ? <b className="text-sm tabular-nums">{times}× no dia</b> : <span />}
        <Icon name="plus" size={20} className="text-mute" />
      </button>
    </li>
  );
}

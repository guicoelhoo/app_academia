"use client";
// Meta do mês em conjunto e a semana de cada um. Participar é ter uma meta (profiles.month_goal):
// sem ela a pessoa não aparece para ninguém nem vê a dos outros. O banco (friend_month) só devolve
// quem participa. Pedido à parte do resto da aba: se falhar, só esta seção avisa.
import { useCallback, useEffect, useState } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { Face } from "@/components/Face";
import { toast } from "@/components/Toast";
import { Button, Card, SectionTitle, cx } from "@/components/ui/primitives";
import { fmt } from "@/domain/format";
import {
  GOAL_MAX,
  type GoalRow,
  groupGoal,
  monthEnd,
  suggestedGoal,
  weekDays,
} from "@/domain/monthGoal";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Training } from "@/store/useTraining";
import type { Avatars } from "./Feed";

const DAY = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];
const daysText = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;

export function MonthGoal({ t, avatars }: { t: Training; avatars: Avatars }) {
  const db = supabaseBrowser();
  const { today } = t;
  // null = carregando; lista vazia = não participa.
  const [rows, setRows] = useState<GoalRow[] | "error" | null>(null);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await db.rpc("friend_month", { p_today: today });
    return error ? ("error" as const) : ((data ?? []) as GoalRow[]);
  }, [db, today]);
  useEffect(() => {
    let live = true;
    void load().then((r) => {
      if (live) setRows(r);
    });
    return () => {
      live = false;
    };
  }, [load]);

  async function save(goal: number | null) {
    const { error } = await db.from("profiles").update({ month_goal: goal }).eq("id", t.profile.id);
    if (error) return toast("Não deu para salvar agora. Tente de novo");
    setRows(await load());
    setEditing(false);
  }

  if (rows == null)
    return <div className="h-40 rounded-xl bg-card" aria-busy="true" aria-label="Carregando" />;
  if (rows === "error")
    return (
      <section className="grid gap-2">
        <SectionTitle title="Meta do mês" />
        <p className="text-sm text-mute">Não deu para carregar a meta agora.</p>
        <Button
          size="sm"
          className="justify-self-start"
          onClick={async () => {
            setRows(null);
            setRows(await load());
          }}
        >
          Tentar de novo
        </Button>
      </section>
    );

  const mine = rows.find((r) => r.is_me);
  const friends = rows.length - 1;
  const { goal, days, left, pct } = groupGoal(rows);
  return (
    <>
      {!mine ? (
        <Card>
          <h3 className="text-xl">Meta do mês em conjunto</h3>
          <p className="text-mute">
            Cada um escolhe quantos dias quer treinar no mês, e as metas se somam. Os amigos que
            também participam veem a sua meta e em que dias da semana você treinou. Treinos, cargas,
            peso e comida continuam só seus.
          </p>
          <Button variant="primary" className="justify-self-start" onClick={() => setEditing(true)}>
            Escolher minha meta
          </Button>
        </Card>
      ) : (
        <section className="grid gap-3">
          <SectionTitle
            title="Meta do mês"
            aside={friends ? `Você e ${friends} ${friends === 1 ? "amigo" : "amigos"}` : undefined}
          />
          <p className="flex items-baseline gap-2">
            <b className="display text-[40px] tabular-nums">{days}</b>
            <span className="text-mute">de {daysText(goal)} de treino</span>
          </p>
          <span
            role="progressbar"
            aria-label="Meta do mês"
            aria-valuemin={0}
            aria-valuemax={goal}
            aria-valuenow={Math.min(days, goal)}
            className="h-2 overflow-hidden rounded-full bg-card-3"
          >
            <i className="block h-full rounded-full bg-acc" style={{ width: `${pct}%` }} />
          </span>
          <p className="text-sm text-mute">
            {left
              ? `${left === 1 ? "Falta" : "Faltam"} ${left} até ${fmt(monthEnd(today))}.`
              : "Meta do mês batida."}
            {friends ? "" : " Os amigos que escolherem uma meta somam aqui."}
          </p>
          <ul className="grid" aria-label="A semana de cada um">
            {rows.map((r) => (
              <Person key={r.user_id} r={r} today={today} avatar={avatars[r.user_id]} />
            ))}
          </ul>
          <button
            onClick={() => setEditing(true)}
            className="press min-h-11 justify-self-start text-sm font-semibold text-mute"
          >
            Mudar minha meta
          </button>
        </section>
      )}
      <BottomSheet open={editing} onClose={() => setEditing(false)} title="Minha meta do mês">
        {editing ? (
          <EditGoal
            start={mine?.goal ?? suggestedGoal(t.program.weekPattern, today)}
            suggested={!mine}
            onSave={save}
          />
        ) : null}
      </BottomSheet>
    </>
  );
}

function Person({ r, today, avatar }: { r: GoalRow; today: string; avatar?: string }) {
  const name = r.is_me ? "Você" : r.name.split(" ")[0];
  const week = weekDays(today);
  const trained = week.flatMap((d, n) => (r.week.includes(d) ? [DAY[n]] : []));
  return (
    <li className="grid grid-cols-[40px_1fr] items-center gap-3 border-t border-line py-3">
      <Face name={r.name} path={avatar} />
      <span className="grid gap-2">
        <span className="flex items-baseline justify-between gap-3">
          <b className="min-w-0 truncate font-semibold">{name}</b>
          <span className="text-sm whitespace-nowrap text-mute tabular-nums">
            <b className="font-semibold text-ink">{r.days}</b> de {daysText(r.goal)}
          </span>
        </span>
        <span
          role="img"
          aria-label={`Esta semana: ${trained.length ? trained.join(", ") : "nenhum treino ainda"}`}
          className="grid grid-cols-7 gap-1.5"
        >
          {week.map((d, n) => (
            <span key={d} className="grid justify-items-center gap-1">
              <i
                className={cx(
                  "h-1.5 w-full rounded-full",
                  r.week.includes(d) ? (r.is_me ? "bg-acc" : "bg-ink-2") : "bg-card-3",
                )}
              />
              <small className={cx("text-xs", d === today ? "font-bold text-ink" : "text-mute")}>
                {DAY[n].slice(0, 3)}
              </small>
            </span>
          ))}
        </span>
      </span>
    </li>
  );
}

function EditGoal({
  start,
  suggested,
  onSave,
}: {
  start: number;
  /** true: quem ainda não participa vê a sugestão da ficha. */
  suggested: boolean;
  onSave: (goal: number | null) => Promise<void>;
}) {
  const [n, setN] = useState(start);
  const [busy, setBusy] = useState(false);
  const run = async (goal: number | null) => {
    setBusy(true);
    await onSave(goal);
    setBusy(false);
  };
  const step = "size-14 px-0 text-2xl";
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-center gap-6">
        <Button
          className={step}
          aria-label="Um dia a menos"
          disabled={n <= 1}
          onClick={() => setN(n - 1)}
        >
          −
        </Button>
        <span className="grid min-w-24 justify-items-center" aria-live="polite">
          <b className="display text-[56px] tabular-nums">{n}</b>
          <small className="text-sm text-mute">{n === 1 ? "dia no mês" : "dias no mês"}</small>
        </span>
        <Button
          className={step}
          aria-label="Um dia a mais"
          disabled={n >= GOAL_MAX}
          onClick={() => setN(n + 1)}
        >
          +
        </Button>
      </div>
      <p className="text-sm text-mute">
        {suggested ? "Começa pelos dias de treino da sua ficha. " : ""}
        Vale para todos os meses, até você mudar.
      </p>
      <Button variant="primary" block disabled={busy} onClick={() => run(n)}>
        {suggested ? "Participar" : "Salvar"}
      </Button>
      {suggested ? null : (
        <Button variant="ghost" block disabled={busy} onClick={() => run(null)}>
          Sair da meta em conjunto
        </Button>
      )}
    </div>
  );
}

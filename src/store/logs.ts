"use client";
// Registros do usuário (o que ele já fez), em memória, com gravação no Supabase.
// Cada mudança aparece na hora na tela e é enviada em seguida, agrupada por registro.
// Na fase 6 a gravação passa a ir primeiro para o IndexedDB, com fila de sincronização.
import { create } from "zustand";
import type { Feel, Makeup, PrRecord, SessionLog, Sessions } from "@/domain/types";
import { supabaseBrowser } from "@/lib/supabase/client";

export type DailyLog = {
  slept_well?: boolean | null;
  protein_hit?: boolean | null;
  water_cups?: number | null;
  soreness?: number | null;
  steps?: number | null;
};
import type { MealsDay } from "@/domain/types";

/** Refeições do dia no formato do domínio (para totais de macros). */
export function mealsDayOf(
  s: { meals: Record<string, Record<string, number>>; extras: Record<string, ExtraFood[]> },
  date: string,
): MealsDay {
  return {
    planned: s.meals[date] ?? {},
    extra: (s.extras[date] ?? []).map((x) => ({ n: x.name, kcal: x.kcal, p: x.p, c: x.c, g: x.g })),
  };
}

export type ExtraFood = { id: string; name: string; kcal: number; p: number; c: number; g: number };
export type Win = { id: string; date: string; text: string };
export type Checkin = {
  worked: string;
  off: string;
  adjust: string;
  summary: unknown;
  date: string;
};
export type SyncStatus = "synced" | "saving" | "local";

type LogState = {
  ready: boolean;
  userId: string | null;
  programId: string | null;
  startDate: string;
  makeup: Makeup;
  prep: Record<string, boolean>;
  sessions: Sessions;
  daily: Record<string, DailyLog>;
  meals: Record<string, Record<string, number>>;
  extras: Record<string, ExtraFood[]>;
  weights: Record<string, number>;
  prs: Record<string, PrRecord>;
  wins: Win[];
  checkins: Record<number, Checkin>;
  sync: SyncStatus;

  load: (userId: string, programId: string, fallbackStart: string) => Promise<void>;
  updateSession: (i: number, patch: Partial<SessionLog>) => void;
  setDaily: (date: string, patch: DailyLog) => void;
  setMeal: (date: string, slot: string, option: number | null) => void;
  addExtra: (date: string, food: Omit<ExtraFood, "id">) => void;
  removeExtra: (date: string, id: string) => void;
  setWeight: (date: string, kg: number) => void;
  setPr: (key: string, rec: PrRecord) => void;
  addWin: (date: string, text: string) => void;
  saveCheckin: (week: number, c: Checkin) => void;
  setMakeup: (m: Makeup) => void;
  setPrep: (key: string, on: boolean) => void;
};

// ---------- fila de gravação: uma escrita por registro, a mais recente vence ----------
type Job = { table: string; row: Record<string, unknown>; onConflict?: string };
const pending = new Map<string, Job>();
let timer: ReturnType<typeof setTimeout> | null = null;
let flushing = false;

function enqueue(key: string, job: Job, set: (s: Partial<LogState>) => void) {
  pending.set(key, job);
  set({ sync: "saving" });
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => flush(set), 600);
}

async function flush(set: (s: Partial<LogState>) => void) {
  if (flushing) return;
  flushing = true;
  const supabase = supabaseBrowser();
  let failed = false;
  for (const [key, job] of [...pending]) {
    const { error } = await supabase
      .from(job.table)
      .upsert(job.row, { onConflict: job.onConflict });
    if (error) {
      failed = true;
      break; // tenta de novo mais tarde, na mesma ordem
    }
    if (pending.get(key) === job) pending.delete(key);
  }
  flushing = false;
  if (failed) {
    set({ sync: "local" });
    timer = setTimeout(() => flush(set), 5000);
  } else if (pending.size) {
    flush(set);
  } else {
    set({ sync: "synced" });
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => pending.size && flush(useLogs.setState));
}

const now = () => new Date().toISOString();
const ms = (v: string | null) => (v ? Date.parse(v) : null);
const iso = (v: number | null | undefined) => (v ? new Date(v).toISOString() : null);

type SessionRow = {
  day_index: number;
  checked: Record<string, boolean>;
  weights: Record<string, string>;
  feel: Feel | null;
  notes: string | null;
  pain: boolean;
  skip_ack: boolean;
  done_on: string | null;
  started_at: string | null;
  finished_at: string | null;
};

export const useLogs = create<LogState>((set, get) => ({
  ready: false,
  userId: null,
  programId: null,
  startDate: "",
  makeup: null,
  prep: {},
  sessions: {},
  daily: {},
  meals: {},
  extras: {},
  weights: {},
  prs: {},
  wins: [],
  checkins: {},
  sync: "synced",

  async load(userId, programId, fallbackStart) {
    const db = supabaseBrowser();
    const live = <T>(q: PromiseLike<{ data: T[] | null }>) => q.then((r) => r.data ?? []);
    const [state, sessions, daily, meals, extras, weights, prs, wins, checkins] = await Promise.all(
      [
        db
          .from("program_state")
          .select("start_date, makeup, prep")
          .eq("program_id", programId)
          .maybeSingle(),
        live<SessionRow>(
          db
            .from("workout_sessions")
            .select("*")
            .eq("program_id", programId)
            .is("deleted_at", null),
        ),
        live<DailyLog & { date: string }>(db.from("daily_logs").select("*").is("deleted_at", null)),
        live<{ date: string; slot: string; option_index: number }>(
          db.from("meal_choices").select("date, slot, option_index").is("deleted_at", null),
        ),
        live<ExtraFood & { date: string }>(
          db.from("extra_foods").select("id, date, name, kcal, p, c, g").is("deleted_at", null),
        ),
        live<{ date: string; kg: number }>(
          db.from("body_weights").select("date, kg").is("deleted_at", null),
        ),
        live<{
          key: string;
          weight_kg: number;
          reps: number | null;
          date: string;
          note: string | null;
        }>(db.from("prs").select("key, weight_kg, reps, date, note").is("deleted_at", null)),
        live<Win>(db.from("wins").select("id, date, text").is("deleted_at", null).order("date")),
        live<Checkin & { week: number }>(
          db
            .from("checkins")
            .select("week, worked, off, adjust, summary, date")
            .eq("program_id", programId)
            .is("deleted_at", null),
        ),
      ],
    );

    const s: Sessions = {};
    for (const r of sessions)
      s[r.day_index] = {
        checked: r.checked ?? {},
        weights: r.weights ?? {},
        feel: r.feel,
        notes: r.notes,
        pain: r.pain,
        skipAck: r.skip_ack,
        doneOn: r.done_on,
        startedAt: ms(r.started_at),
        finishedAt: ms(r.finished_at),
      };
    const group = <T extends { date: string }>(rows: T[]) => {
      const out: Record<string, T[]> = {};
      for (const r of rows) (out[r.date] ??= []).push(r);
      return out;
    };

    set({
      ready: true,
      userId,
      programId,
      startDate: state.data?.start_date ?? fallbackStart,
      makeup: (state.data?.makeup as Makeup) ?? null,
      prep: (state.data?.prep as Record<string, boolean>) ?? {},
      sessions: s,
      daily: Object.fromEntries(daily.map(({ date, ...d }) => [date, d])),
      meals: Object.fromEntries(
        Object.entries(group(meals)).map(([d, rows]) => [
          d,
          Object.fromEntries(rows.map((r) => [r.slot, r.option_index])),
        ]),
      ),
      extras: Object.fromEntries(
        Object.entries(group(extras)).map(([d, rows]) => [
          d,
          rows.map((x) => ({
            id: x.id,
            name: x.name,
            kcal: +x.kcal,
            p: +x.p,
            c: +x.c,
            g: +x.g,
          })),
        ]),
      ),
      weights: Object.fromEntries(weights.map((w) => [w.date, Number(w.kg)])),
      prs: Object.fromEntries(
        prs.map((p) => [
          p.key,
          { w: Number(p.weight_kg), r: p.reps, d: p.date, note: p.note ?? undefined },
        ]),
      ),
      wins,
      checkins: Object.fromEntries(checkins.map(({ week, ...c }) => [week, c])),
      sync: "synced",
    });
  },

  updateSession(i, patch) {
    const { sessions, programId, userId } = get();
    const cur = sessions[i] ?? { checked: {}, weights: {} };
    const next: SessionLog = { ...cur, ...patch };
    set({ sessions: { ...sessions, [i]: next } });
    enqueue(
      `s:${i}`,
      {
        table: "workout_sessions",
        onConflict: "program_id,day_index",
        row: {
          program_id: programId,
          day_index: i,
          user_id: userId,
          checked: next.checked,
          weights: next.weights,
          feel: next.feel ?? null,
          notes: next.notes ?? null,
          pain: !!next.pain,
          skip_ack: !!next.skipAck,
          done_on: next.doneOn ?? null,
          started_at: iso(next.startedAt),
          finished_at: iso(next.finishedAt),
          updated_at: now(),
          deleted_at: null,
        },
      },
      set,
    );
  },

  setDaily(date, patch) {
    const d = { ...get().daily[date], ...patch };
    set({ daily: { ...get().daily, [date]: d } });
    enqueue(
      `d:${date}`,
      {
        table: "daily_logs",
        onConflict: "user_id,date",
        row: { user_id: get().userId, date, ...d, updated_at: now(), deleted_at: null },
      },
      set,
    );
  },

  setMeal(date, slot, option) {
    const day = { ...get().meals[date] };
    if (option == null) delete day[slot];
    else day[slot] = option;
    set({ meals: { ...get().meals, [date]: day } });
    enqueue(
      `m:${date}:${slot}`,
      {
        table: "meal_choices",
        onConflict: "user_id,date,slot",
        row: {
          user_id: get().userId,
          date,
          slot,
          option_index: option ?? 0,
          updated_at: now(),
          deleted_at: option == null ? now() : null,
        },
      },
      set,
    );
  },

  addExtra(date, food) {
    const item = { ...food, id: crypto.randomUUID() };
    set({ extras: { ...get().extras, [date]: [...(get().extras[date] ?? []), item] } });
    enqueue(
      `x:${item.id}`,
      { table: "extra_foods", row: { ...item, user_id: get().userId, date, updated_at: now() } },
      set,
    );
  },

  removeExtra(date, id) {
    const item = (get().extras[date] ?? []).find((x) => x.id === id);
    if (!item) return;
    set({
      extras: { ...get().extras, [date]: (get().extras[date] ?? []).filter((x) => x.id !== id) },
    });
    enqueue(
      `x:${id}`,
      {
        table: "extra_foods",
        row: { ...item, user_id: get().userId, date, updated_at: now(), deleted_at: now() },
      },
      set,
    );
  },

  setWeight(date, kg) {
    set({ weights: { ...get().weights, [date]: kg } });
    enqueue(
      `w:${date}`,
      {
        table: "body_weights",
        onConflict: "user_id,date",
        row: { user_id: get().userId, date, kg, updated_at: now(), deleted_at: null },
      },
      set,
    );
  },

  setPr(key, rec) {
    set({ prs: { ...get().prs, [key]: rec } });
    enqueue(
      `p:${key}`,
      {
        table: "prs",
        onConflict: "user_id,key",
        row: {
          user_id: get().userId,
          key,
          weight_kg: rec.w,
          reps: rec.r ?? null,
          date: rec.d,
          note: rec.note ?? null,
          updated_at: now(),
          deleted_at: null,
        },
      },
      set,
    );
  },

  addWin(date, text) {
    const w: Win = { id: crypto.randomUUID(), date, text: text.slice(0, 280) };
    set({ wins: [...get().wins, w] });
    enqueue(
      `win:${w.id}`,
      { table: "wins", row: { ...w, user_id: get().userId, updated_at: now() } },
      set,
    );
  },

  saveCheckin(week, c) {
    set({ checkins: { ...get().checkins, [week]: c } });
    enqueue(
      `c:${week}`,
      {
        table: "checkins",
        onConflict: "program_id,week",
        row: {
          program_id: get().programId,
          week,
          user_id: get().userId,
          ...c,
          updated_at: now(),
          deleted_at: null,
        },
      },
      set,
    );
  },

  setMakeup(m) {
    set({ makeup: m });
    saveState(get, set);
  },

  setPrep(key, on) {
    set({ prep: { ...get().prep, [key]: on } });
    saveState(get, set);
  },
}));

function saveState(get: () => LogState, set: (s: Partial<LogState>) => void) {
  const { programId, userId, startDate, makeup, prep } = get();
  enqueue(
    "state",
    {
      table: "program_state",
      onConflict: "program_id",
      row: {
        program_id: programId,
        user_id: userId,
        start_date: startDate,
        makeup,
        prep,
        updated_at: now(),
      },
    },
    set,
  );
}

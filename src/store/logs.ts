"use client";
// Registros do usuário (o que ele já fez): em memória para a tela, copiados no aparelho
// (IndexedDB) para abrir sem internet, e enviados ao Supabase por uma fila que também fica no
// aparelho. Cada mudança aparece na hora e é enviada em seguida, agrupada por registro.
import { create } from "zustand";
import type { BodyScan } from "@/domain/bodyScan";
import type { Feel, Makeup, PrRecord, SessionLog, Sessions } from "@/domain/types";
import { reportError } from "@/lib/reportError";
import { supabaseBrowser } from "@/lib/supabase/client";
import { dropDevice, readDevice, writeDevice } from "@/offline/device";

export type DailyLog = {
  slept_well?: boolean | null;
  protein_hit?: boolean | null;
  water_cups?: number | null;
  soreness?: number | null;
  steps?: number | null;
};
import type { MealsDay } from "@/domain/types";
import { allRows } from "@/lib/allRows";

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

export type LogState = {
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
  /** Bioimpedância por data. */
  scans: Record<string, BodyScan>;
  sync: SyncStatus;
  /** Sem cópia no aparelho e sem rede: não há o que mostrar (a tela avisa em vez de carregar). */
  unavailable: boolean;

  load: (userId: string, programId: string, fallbackStart: string) => Promise<void>;
  updateSession: (i: number, patch: Partial<SessionLog>) => void;
  setDaily: (date: string, patch: DailyLog) => void;
  setMeal: (date: string, slot: string, option: number | null) => void;
  /** Devolve o id, para poder desfazer. */
  addExtra: (date: string, food: Omit<ExtraFood, "id">) => string;
  removeExtra: (date: string, id: string) => void;
  setWeight: (date: string, kg: number) => void;
  setPr: (key: string, rec: PrRecord) => void;
  addWin: (date: string, text: string) => void;
  saveCheckin: (week: number, c: Checkin) => void;
  saveScan: (scan: BodyScan) => void;
  removeScan: (date: string) => void;
  setMakeup: (m: Makeup) => void;
  setPrep: (key: string, on: boolean) => void;
};

const BLANK = {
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
  scans: {},
  sync: "synced",
} satisfies Partial<LogState>;

/** O que vai para a cópia no aparelho. */
const DATA_KEYS = [
  "startDate",
  "makeup",
  "prep",
  "sessions",
  "daily",
  "meals",
  "extras",
  "weights",
  "prs",
  "wins",
  "checkins",
  "scans",
] as const;
type LogData = Pick<LogState, (typeof DATA_KEYS)[number]> & { programId: string };

// ---------- fila de gravação: uma escrita por registro, a mais recente vence ----------
// A fila também fica no aparelho (outbox): se o app fechar sem internet, nada se perde.
// O updated_at de cada linha é o da edição, então o banco ordena certo mesmo horas depois.
type Job = { table: string; row: Record<string, unknown>; onConflict?: string };
const pending = new Map<string, Job>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let flushing = false;
let meta: { userId: string; programId: string; fallbackStart: string } | null = null;

const RETRY_MS = 8000;
const REFRESH_MS = 60_000;

function saveOutbox() {
  const uid = useLogs.getState().userId;
  if (uid) void writeDevice(uid, "outbox", Object.fromEntries(pending));
}

/** Grava a cópia da tela no aparelho. Junto com a fila, para o app poder fechar a qualquer hora. */
function saveSnapshot() {
  const s = useLogs.getState();
  if (!s.ready || !s.userId || !s.programId) return;
  const data = Object.fromEntries(DATA_KEYS.map((k) => [k, s[k]]));
  void writeDevice(s.userId, "logs", { ...data, programId: s.programId });
}

function enqueue(key: string, job: Job, set: (s: Partial<LogState>) => void) {
  pending.set(key, job);
  saveOutbox();
  saveSnapshot();
  set({ sync: "saving" });
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => flush(set), 600);
}

/** Erro do próprio dado (ex.: valor fora do limite): tentar de novo não adianta. */
/**
 * Recusa definitiva do banco (dado inválido, coluna que não existe mais, permissão): tentar de novo
 * não adianta e travaria a fila inteira. Sem rede (status 0), 5xx, 401, 408 e 429 tentam de novo.
 */
const permanent = (status: number, code?: string) =>
  (!!code && /^(22|23)/.test(code)) ||
  (status >= 400 && status < 500 && ![401, 408, 429].includes(status));

/** Envia a fila. Devolve true se ela ficou vazia. */
async function flush(set: (s: Partial<LogState>) => void): Promise<boolean> {
  if (flushing) return false;
  flushing = true;
  const supabase = supabaseBrowser();
  let failed = false;
  for (const [key, job] of [...pending]) {
    let error: { code?: string; message?: string } | null = null;
    let status = 0;
    try {
      ({ error, status } = await supabase
        .from(job.table)
        .upsert(job.row, { onConflict: job.onConflict }));
    } catch (e) {
      error = { message: String(e) };
    }
    if (error && !permanent(status, error.code)) {
      failed = true;
      break; // tenta de novo mais tarde, na mesma ordem
    }
    if (error) {
      console.warn("Gravação recusada pelo banco e descartada:", job.table, error.message);
      // Só a tabela e o código: a mensagem do banco pode repetir o valor digitado.
      reportError("gravacao", `${job.table} recusou (${status} ${error.code ?? ""})`);
    }
    if (pending.get(key) === job) pending.delete(key);
  }
  saveOutbox();
  flushing = false;
  if (failed) {
    set({ sync: "local" });
    scheduleSync(RETRY_MS);
    return false;
  }
  if (pending.size) return flush(set);
  set({ sync: "synced" });
  return true;
}

/**
 * Envia a fila agora e espera. Devolve true se não sobrou nada para enviar.
 * Usado antes de sair da conta: com envio pendente, sair apagaria registros.
 */
export async function flushNow(): Promise<boolean> {
  for (let n = 0; flushing && n < 50; n++) await new Promise((r) => setTimeout(r, 100));
  if (!pending.size) return true;
  return flush(useLogs.setState);
}

function scheduleSync(ms: number) {
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => void syncNow(), ms);
}

/** Envia o que falta e, com a fila vazia, traz do Supabase o estado atual (outros aparelhos). */
async function syncNow() {
  if (!meta) return;
  const set = useLogs.setState;
  const offline = () => {
    if (!useLogs.getState().ready) set({ unavailable: true });
    scheduleSync(RETRY_MS);
  };
  if (pending.size && !(await flush(set))) return offline();
  const m = meta;
  try {
    const data = await pullAll(m.programId, m.fallbackStart);
    // Se algo foi editado durante a leitura, o que está na tela é mais novo: tenta depois.
    if (meta !== m || pending.size) return scheduleSync(RETRY_MS);
    set({
      ...data,
      ready: true,
      userId: m.userId,
      programId: m.programId,
      sync: "synced",
      unavailable: false,
    });
    // Grava a cópia já: se o app fechar ou a rede cair logo depois, ele ainda abre offline.
    saveSnapshot();
    scheduleSync(REFRESH_MS);
  } catch {
    set({ sync: "local" });
    offline();
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => void syncNow());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void syncNow();
  });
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
  ...BLANK,
  ready: false,
  userId: null,
  programId: null,
  unavailable: false,

  async load(userId, programId, fallbackStart) {
    meta = { userId, programId, fallbackStart };
    let cur = get();
    if (cur.userId && cur.userId !== userId) {
      // Outra pessoa entrou neste aparelho: nada do usuário anterior fica na memória.
      // (A fila dele continua guardada no aparelho, separada, e sobe quando ele voltar.)
      pending.clear();
      set({ ...BLANK, ready: false, userId: null, programId: null, unavailable: false });
      cur = get();
    }
    if (!cur.ready || cur.userId !== userId || cur.programId !== programId) {
      // Abre na hora com o que está no aparelho; a rede atualiza depois.
      const [snap, outbox] = await Promise.all([
        readDevice<LogData>(userId, "logs"),
        readDevice<Record<string, Job>>(userId, "outbox"),
      ]);
      if (outbox && !pending.size) for (const [k, j] of Object.entries(outbox)) pending.set(k, j);
      if (snap && snap.programId === programId)
        set({
          ...BLANK,
          ...snap,
          ready: true,
          userId,
          programId,
          sync: pending.size ? "local" : "synced",
        });
      else set({ userId, programId });
    }
    await syncNow();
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
    return item.id;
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

  saveScan(scan) {
    set({ scans: { ...get().scans, [scan.date]: scan } });
    enqueue(
      `scan:${scan.date}`,
      {
        table: "body_scans",
        onConflict: "user_id,date",
        row: { user_id: get().userId, ...scanToRow(scan), updated_at: now(), deleted_at: null },
      },
      set,
    );
    // O peso da medição vale como peso do dia, se ainda não houver um.
    if (get().weights[scan.date] == null) get().setWeight(scan.date, scan.weight);
  },

  removeScan(date) {
    const scan = get().scans[date];
    if (!scan) return;
    const scans = { ...get().scans };
    delete scans[date];
    set({ scans });
    enqueue(
      `scan:${date}`,
      {
        table: "body_scans",
        onConflict: "user_id,date",
        row: { user_id: get().userId, ...scanToRow(scan), updated_at: now(), deleted_at: now() },
      },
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

/** Lê tudo do Supabase. Lança erro se faltar rede: quem chama decide o que fazer. */
async function pullAll(programId: string, fallbackStart: string): Promise<LogData> {
  const db = supabaseBrowser();
  // Qualquer erro (ex.: sem internet) aborta a leitura: nunca trocar os dados por listas vazias.
  const live = <T>(q: PromiseLike<{ data: T[] | null; error: unknown }>) =>
    q.then((r) => {
      if (r.error) throw r.error;
      return r.data ?? [];
    });
  const [state, sessions, daily, meals, extras, weights, prs, wins, checkins, scans] =
    await Promise.all([
      db
        .from("program_state")
        .select("start_date, makeup, prep")
        .eq("program_id", programId)
        .maybeSingle(),
      live<SessionRow>(
        db.from("workout_sessions").select("*").eq("program_id", programId).is("deleted_at", null),
      ),
      // As que crescem todo dia passam de uma página com alguns meses de uso.
      allRows<DailyLog & { date: string }>((from, to) =>
        db.from("daily_logs").select("*").is("deleted_at", null).order("date").range(from, to),
      ),
      allRows<{ date: string; slot: string; option_index: number }>((from, to) =>
        db
          .from("meal_choices")
          .select("date, slot, option_index")
          .is("deleted_at", null)
          .order("date")
          .order("slot")
          .range(from, to),
      ),
      allRows<ExtraFood & { date: string }>((from, to) =>
        db
          .from("extra_foods")
          .select("id, date, name, kcal, p, c, g")
          .is("deleted_at", null)
          .order("date")
          .order("updated_at")
          .order("id")
          .range(from, to),
      ),
      allRows<{ date: string; kg: number }>((from, to) =>
        db
          .from("body_weights")
          .select("date, kg")
          .is("deleted_at", null)
          .order("date")
          .range(from, to),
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
      live<ScanRow>(db.from("body_scans").select(SCAN_COLS).is("deleted_at", null)),
    ]);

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

  if (state.error) throw state.error;
  return {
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
    scans: Object.fromEntries(scans.map((r) => [r.date, rowToScan(r)])),
  };
}

// ---------- cópia no aparelho ----------
// Edições gravam a cópia na hora (enqueue); o que vem do Supabase grava aqui, agrupado.
let snapTimer: ReturnType<typeof setTimeout> | null = null;
useLogs.subscribe(() => {
  if (snapTimer) clearTimeout(snapTimer);
  snapTimer = setTimeout(saveSnapshot, 800);
});

/** Ao sair da conta: para timers e esquece tudo da memória (nada mais é gravado no aparelho). */
export function resetLogs() {
  for (const t of [snapTimer, syncTimer, flushTimer]) if (t) clearTimeout(t);
  pending.clear();
  meta = null;
  useLogs.setState({ ...BLANK, ready: false, userId: null, programId: null, unavailable: false });
}

/** Esquece a cópia dos registros (depois de zerar o programa, a próxima abertura lê do banco). */
export async function forgetLogsCopy(userId: string) {
  if (snapTimer) clearTimeout(snapTimer);
  await dropDevice(userId, "logs");
}

// ---------- bioimpedância: linha do banco ↔ domínio ----------
const SCAN_COLS =
  "date, weight_kg, fat_kg, fat_pct, muscle_kg, fat_free_kg, water_kg, protein_kg, mineral_kg, visceral, subcutaneous_kg, bmr_kcal, bmi, segments";
type ScanRow = {
  date: string;
  weight_kg: number;
  fat_kg: number | null;
  fat_pct: number | null;
  muscle_kg: number | null;
  fat_free_kg: number | null;
  water_kg: number | null;
  protein_kg: number | null;
  mineral_kg: number | null;
  visceral: number | null;
  subcutaneous_kg: number | null;
  bmr_kcal: number | null;
  bmi: number | null;
  segments: BodyScan["segments"];
};
const num = (v: number | string | null | undefined) => (v == null ? null : Number(v));

function rowToScan(r: ScanRow): BodyScan {
  return {
    date: r.date,
    weight: Number(r.weight_kg),
    fat: num(r.fat_kg),
    fatPct: num(r.fat_pct),
    muscle: num(r.muscle_kg),
    fatFree: num(r.fat_free_kg),
    water: num(r.water_kg),
    protein: num(r.protein_kg),
    mineral: num(r.mineral_kg),
    visceral: num(r.visceral),
    subcut: num(r.subcutaneous_kg),
    bmr: num(r.bmr_kcal),
    bmi: num(r.bmi),
    segments: r.segments ?? null,
  };
}

function scanToRow(s: BodyScan): ScanRow {
  return {
    date: s.date,
    weight_kg: s.weight,
    fat_kg: s.fat ?? null,
    fat_pct: s.fatPct ?? null,
    muscle_kg: s.muscle ?? null,
    fat_free_kg: s.fatFree ?? null,
    water_kg: s.water ?? null,
    protein_kg: s.protein ?? null,
    mineral_kg: s.mineral ?? null,
    visceral: s.visceral ?? null,
    subcutaneous_kg: s.subcut ?? null,
    bmr_kcal: s.bmr ?? null,
    bmi: s.bmi ?? null,
    segments: s.segments ?? null,
  };
}

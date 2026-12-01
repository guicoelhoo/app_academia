// Paridade com o app antigo: roda o JavaScript de legacy/app.html numa VM e compara, em cenários
// aleatórios, com as funções de src/domain. Só funciona na máquina que tem legacy/ (fora do Git).
// Uso: npm run parity
import { existsSync, readFileSync } from "node:fs";
import vm from "node:vm";
import { addDays } from "../src/domain/dates";
import { mealsTotals, proteinHit } from "../src/domain/nutrition";
import { codeAt, exerciseList, setKeys } from "../src/domain/program/calendar";
import type { Program } from "../src/domain/program/schema";
import {
  activeIndex,
  doneList,
  lastWeight,
  missedIn,
  prUpdateFor,
  previousVolume,
  progressOf,
  sessionVolume,
  streak,
  trend,
} from "../src/domain/training";
import type { MealsDay, PrRecord, Sessions } from "../src/domain/types";

const HTML = "legacy/app.html";
const PROGRAM = "legacy/program2.json";
if (!existsSync(HTML) || !existsSync(PROGRAM)) {
  console.log("legacy/ não encontrado: paridade pulada.");
  process.exit(0);
}

const programJson = readFileSync(PROGRAM, "utf8");
const program = JSON.parse(programJson) as Program;
// minutos já vêm no program2.json; os campos extras (accent) são ignorados pelo domínio.

// ---------- carrega o legado numa VM ----------
const html = readFileSync(HTML, "utf8");
const code = html.split("<script>\n")[1].split("</script>")[0];
const patched = code
  .replace(
    "const today = () => qs.get('dia') || isoOf(new Date());",
    "const today = () => globalThis.__today;",
  )
  .replace(
    /render\(true\);\s*\}\s*$/,
    `globalThis.L = { setS: v => { S = v; }, blank, codeAt, progressOf, lastWeight, trend, sessVolume, prevVolume,
       missedIn, streak, mealsOf, proteinHit, doneList, activeIdx, autoPR, idxOf };
     }`,
  );
const el = () =>
  new Proxy(
    {},
    {
      get: (_t, p) =>
        p === "classList"
          ? { add() {}, remove() {}, toggle() {}, contains: () => false }
          : p === "textContent"
            ? programJson
            : p === "dataset"
              ? {}
              : p === "style"
                ? {}
                : typeof p === "string" && /^(set|add|remove|append|focus|click|scroll)/.test(p)
                  ? () => {}
                  : undefined,
      set: () => true,
    },
  );
const ctx: Record<string, unknown> = {
  document: {
    getElementById: () => ({ textContent: programJson }),
    querySelector: () => el(),
    addEventListener() {},
    createElement: () => el(),
    body: el(),
    documentElement: el(),
  },
  localStorage: { getItem: () => null, setItem() {} },
  location: { search: "", hash: "" },
  history: { replaceState() {} },
  window: { addEventListener() {}, scrollTo() {} },
  navigator: {},
  requestAnimationFrame() {},
  setTimeout: () => 0,
  clearTimeout() {},
  setInterval: () => 0,
  clearInterval() {},
  URLSearchParams,
  console,
};
ctx.window = { ...(ctx.window as object), claude: undefined };
vm.createContext(ctx);
ctx.__today = "2026-11-30";
vm.runInContext(patched, ctx);
type LegacyApi = Record<string, (...a: unknown[]) => unknown> & { setS: (s: unknown) => void };
const L = (ctx as { L: LegacyApi }).L;

// ---------- cenários aleatórios ----------
let seed = 42;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)];
const START = "2026-11-30";

function randomLegacyState() {
  const S = (L.blank as () => Record<string, unknown>)();
  const sessions: Record<number, unknown> = {};
  for (let i = 0; i < 28; i++) {
    const c = codeAt(program, i);
    if (!c || rnd() < 0.25) continue;
    const s: Record<string, unknown> = { c: {}, wt: {} };
    for (const e of exerciseList(program, c, Math.floor(i / 7)))
      for (const k of setKeys(e)) {
        if (rnd() < 0.8) (s.c as Record<string, boolean>)[k] = true;
        if (rnd() < 0.7)
          (s.wt as Record<string, string>)[k] = pick(["40", "52,5", "60", "", "0", "x", "71"]);
      }
    if (rnd() < 0.7) {
      s.done = addDays(START, i + (rnd() < 0.2 ? 2 : 0));
      s.feel = pick(["easy", "right", "brutal", undefined]);
    }
    if (rnd() < 0.15) s.pain = true;
    sessions[i] = s;
  }
  S.sessions = sessions;
  const meals: Record<string, unknown> = {},
    protein: Record<string, boolean> = {};
  for (let d = 0; d < 28; d++) {
    const iso = addDays(START, d);
    if (rnd() < 0.5) {
      const m: Record<string, unknown> = {};
      for (const ml of program.nutrition.meals)
        if (rnd() < 0.6) m[ml.id] = { opt: Math.floor(rnd() * 3), eaten: true };
      if (rnd() < 0.3) m.extra = [{ n: "x", kcal: 200, p: 12, c: 20, g: 5 }];
      meals[iso] = m;
    }
    if (rnd() < 0.2) protein[iso] = true;
  }
  S.meals = meals;
  S.protein = protein;
  S.prs = rnd() < 0.5 ? { squat: { w: 72.5, r: 8, d: "2026-12-01" } } : {};
  S.makeup = rnd() < 0.3 ? { date: addDays(START, 10), idx: 8 } : null;
  return S as Record<string, unknown> & { sessions: Record<number, Record<string, unknown>> };
}

function toNew(S: ReturnType<typeof randomLegacyState>) {
  const sessions: Sessions = {};
  for (const [k, s] of Object.entries(S.sessions))
    sessions[Number(k)] = {
      checked: s.c as Record<string, boolean>,
      weights: s.wt as Record<string, string>,
      feel: (s.feel as "easy") ?? null,
      pain: !!s.pain,
      doneOn: (s.done as string) ?? null,
    };
  const meals: Record<string, MealsDay> = {};
  for (const [d, m] of Object.entries(S.meals as Record<string, Record<string, unknown>>)) {
    const planned: Record<string, number> = {};
    for (const ml of program.nutrition.meals) {
      const x = m[ml.id] as { opt: number; eaten: boolean } | undefined;
      if (x?.eaten) planned[ml.id] = x.opt;
    }
    meals[d] = { planned, extra: (m.extra as MealsDay["extra"]) ?? [] };
  }
  return { sessions, meals, prs: S.prs as Record<string, PrRecord> };
}

let checks = 0,
  fails = 0;
const eq = (label: string, a: unknown, b: unknown) => {
  checks++;
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    fails++;
    if (fails <= 15)
      console.log(
        "DIFERE",
        label,
        "\n  legado:",
        JSON.stringify(a),
        "\n  novo:  ",
        JSON.stringify(b),
      );
  }
};

const exIds = Object.values(program.templates).flatMap((t) =>
  [...t.main, ...t.acc].map((e) => e.id),
);

for (let n = 0; n < 300; n++) {
  const S = randomLegacyState();
  const N = toNew(S);
  L.setS(S);
  for (const ti of [-1, 0, 3, 6, 9, 13, 17, 21, 27, 30]) {
    const today = addDays(START, ti);
    ctx.__today = today;
    eq(`streak ${ti}`, L.streak(), streak(program, N.sessions, ti));
    eq(`activeIdx ${ti}`, L.activeIdx(), activeIndex(ti, today, S.makeup as null));
    if (ti >= 0 && ti < 28)
      eq(
        `missedIn ${ti}`,
        L.missedIn(Math.floor(ti / 7), ti),
        missedIn(program, N.sessions, Math.floor(ti / 7), ti),
      );
    eq(
      `proteinHit ${today}`,
      L.proteinHit(today),
      proteinHit(program, !!(S.protein as Record<string, boolean>)[today], N.meals[today]),
    );
    const lm = L.mealsOf(today) as Record<string, number | boolean>;
    eq(`mealsOf ${today}`, lm, mealsTotals(program, N.meals[today]));
  }
  ctx.__today = "2026-12-10";
  for (let i = 0; i < 28; i++) {
    if (!codeAt(program, i)) continue;
    const lp = L.progressOf(i) as Record<string, unknown>;
    eq(`progressOf ${i}`, lp, progressOf(program, N.sessions, i));
    eq(`trend ${i}`, L.trend(i), trend(program, N.sessions, i));
    eq(`sessVolume ${i}`, L.sessVolume(i), sessionVolume(program, N.sessions, i));
    eq(`prevVolume ${i}`, L.prevVolume(i), previousVolume(program, N.sessions, i));
    for (const id of exIds)
      eq(`lastWeight ${id} ${i}`, L.lastWeight(id, i), lastWeight(N.sessions, id, i));
  }
  eq(
    "doneList",
    (L.doneList() as { i: number; d: string; code: string }[]).map((x) => [x.i, x.d, x.code]),
    doneList(program, N.sessions).map((x) => [x.i, x.d, x.code]),
  );
  // recorde automático: o legado grava em S.prs; comparamos se gravou e o quê
  for (const [id, val] of [
    ["la1", "75"],
    ["la1", "60"],
    ["ub1", "71"],
    ["ua3", "28"],
    ["ua1", "50"],
    ["ua4", "30"],
  ] as const) {
    const before = JSON.stringify(S.prs);
    const prsCopy = JSON.parse(before);
    L.autoPR(id, val);
    const after = S.prs as Record<string, PrRecord>;
    const legacyUpd = JSON.stringify(after) !== before;
    const code = Object.entries(program.templates).find(([, t]) =>
      [...t.main, ...t.acc].some((e) => e.id === id),
    )![0];
    const upd = prUpdateFor(program, prsCopy, code as "UA", id, val, "2026-12-10", 10);
    eq(`autoPR ${id} ${val}`, legacyUpd, !!upd);
    if (upd && legacyUpd) eq(`autoPR valor ${id}`, after[upd.key], upd.record);
    S.prs = prsCopy;
    L.setS(S);
  }
}
console.log(`${checks} comparações, ${fails} diferenças`);
process.exit(fails ? 1 : 0);

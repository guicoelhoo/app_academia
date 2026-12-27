// Lê uma ficha de treino escrita em texto livre (WhatsApp, bloco de notas, planilha colada, PDF ou
// foto) e separa as fichas, os exercícios, as séries e as repetições. Nada some em silêncio: o que
// não for entendido volta em `ignored`, para a pessoa ver.
import type { MuscleGroup } from "../program/schema";
import { flat, groupsIn, guessGroup, matchExercise, type Match } from "./match";

export type ReadExercise = {
  /** A linha como veio. */
  raw: string;
  name: string;
  sets: number | null;
  reps: string | null;
  rest?: string;
  kg?: number;
  note?: string;
  match: Match | null;
  /** Grupo provável quando não está na biblioteca; null = a pessoa escolhe. */
  group: MuscleGroup | null;
};
export type ReadSheet = {
  name: string;
  title: string;
  /** Dias da semana escritos na ficha (0 = segunda). */
  days: number[];
  exercises: ReadExercise[];
  /** As linhas que deram o nome e os subtítulos. */
  heads: string[];
};
export type ReadPlan = { sheets: ReadSheet[]; ignored: string[] };

export const MAX_TEXT = 20_000;

const UNIT = String.raw`(?:s|seg|segs|segundos?|min|mins|minutos?|"|''|')`;
const NUMS = String.raw`\d{1,3}(?:\s*(?:-|–|—|\/|,|\ba\b|\bate\b)\s*\d{1,3})*`;
const FAIL = String.raw`(?:ate (?:a )?)?(?:falha|exaustao|maximo|max\b|amrap)`;
const REPS = String.raw`(?:${NUMS}(?:\s*${UNIT}(?![a-z]))?|${FAIL})`;
const SETS_X = new RegExp(
  String.raw`(?<![\d.,])(\d{1,2})\s*(?:series?|sets?|s)?\s*(?:x|×|\*)\s*(?:de\s*)?(${REPS})(\s*(?:repeticoes|repeticao|reps?)(?![a-z])\.?)?`,
);
const SETS_OF = new RegExp(
  String.raw`(?<![\d.,])(\d{1,2})\s*(?:series?|sets?)\s*(?:de|com|c\/|-|:|,|\/)?\s*(${REPS})(\s*(?:repeticoes|repeticao|reps?)(?![a-z])\.?)?`,
);
const SETS_WORD = /(?:series?|sets?)\s*[:=-]?\s*(\d{1,2})(?!\d)/;
const SETS_ONLY = /(?<!\d)(\d{1,2})\s*(?:series?|sets?)\b/;
const REPS_WORD = new RegExp(String.raw`(?:repeticoes|reps?)\s*[:=-]?\s*(${REPS})`);
const REPS_ONLY = new RegExp(String.raw`(${NUMS})\s*(?:repeticoes|reps?)\b`);
const PYRAMID = /(?<!\d)\d{1,2}(?:\s*[-/,]\s*\d{1,2}){2,}(?!\d)/;
const TIME = /(?<!\d)(\d{1,3}(?:\s*(?:-|–|a)\s*\d{1,3})?)\s*(min|mins|minutos?|')(?![a-z])/;
const REST_WORD =
  /(?:descanso|descansar|desc\.?|intervalo|interv\.?|int\.|pausa|rest)\s*(?:de|:|=|-)?\s*(\d{1,3}(?:\s*(?:-|–|a)\s*\d{1,3})?)\s*(segundos?|segs?|s|minutos?|mins?|min|"|''|')?(?:\s*(\d{1,2})\s*(?:"|''|s))?(?![a-z])/;
const REST_BARE =
  /(?<![\d.,])(\d{1,3})\s*(segundos?|segs?|s|minutos?|mins?|"|''|')(?:\s*(\d{2})\s*(?:"|''))?(?![a-z])/;
const LOAD = /(?<![\d.,])(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:kgs?|quilos?)\b/;
const SIDE = /\b(?:por|cada|p\/|em cada)\s*(?:um dos\s*)?(?:lado|perna|braco|membro)s?\b/;

const DAY =
  /\b(segunda|terca|quarta|quinta|sexta|sabado|domingo|seg|ter|qua|qui|sex|sab|dom)(?:[- ]?feira)?\b/g;
const DAY_N: Record<string, number> = { seg: 0, ter: 1, qua: 2, qui: 3, sex: 4, sab: 5, dom: 6 };
/** Os dias do começo da linha: "Segunda e quinta-feira:", "Seg/Qui -". */
const DAYS_HEAD =
  /^(?:(?:segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|domingo|seg|ter|qua|qui|sex|s[aá]b|dom)(?:[- ]?feiras?)?\.?(?:\s*(?:,|\/|\+|&|\be\b)\s*|\s+(?=(?:segunda|ter[cç]a|quarta|quinta|sexta|s[aá]b|dom)))?)+\s*[-–—:]?\s*/i;
const LABEL =
  /^(?:(?:treino|ficha|sessao|dia|workout|day)\s*[-:#nº°]*\s*([a-g]|\d{1,2}|iv|v|i{1,3})|serie\s*[-:]*\s*([a-g]))(?![a-z0-9])/;
const LETTER = /^([a-g])(?:\s*[-–—:.)]\s*|\s*$)/;
const SPLIT_WORD =
  /^(?:treino (?:de |para )?)?(?:upper|lower|push|pull|legs?|superior(?:es)?|inferior(?:es)?|membros (?:superiores|inferiores)|full ?body|corpo (?:inteiro|todo))\b/;
/** "Leg press", "Pull over", "Push up": exercícios, não a divisão Push/Pull/Legs. */
const NOT_SPLIT = /^(?:leg|pull|push)s?[ -]?(?:press|curl|over|down|ups?|ext|\d)/;
const ONLY_GROUPS =
  /\b(?:treino|de|do|da|dia|e|com|peito|peitoral|costas|dorsal|ombros?|deltoides?|trapezio|biceps|triceps|bracos?|antebracos?|pernas?|quadriceps|posterior(?:es)?|coxas?|gluteos?|panturrilhas?|abdomen|abdominal|abdominais|lombar|cardio|core|superior(?:es)?|inferior(?:es)?|completo)\b/g;
const SKIP =
  /^(?:aquecimento|alongamentos?|mobilidade|desaquecimento|obs|observac|nome|aluno|professor|personal|data|objetivo|inicio|validade|cref|academia|exercicios?$|bom treino|instrucoes)/;
const EVERY =
  /^(?:todos?|todas?|tudo|em todos)\b|\b(?:em )?tod[oa]s (?:os |as )?(?:exercicios|eles)?\s*$/;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const tidy = (s: string) =>
  s
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–—:;,.|/+=>x×]+(?=\S)/i, (m) => (/x/i.test(m) && !/\s|[-:]/.test(m) ? m : ""))
    .replace(/[\s\-–—:;,|/+=]+$/, "")
    .trim();

/** Tira marcadores, negrito do WhatsApp, emojis e a numeração do começo da linha. */
function clean(line: string) {
  return line
    .normalize("NFC")
    .replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, "")
    .replace(/(\d)\ufe0f?\u20e3/g, "$1. ")
    .replace(/[\p{Extended_Pictographic}\ufe0f]/gu, " ")
    .replace(/\u00a0/g, " ")
    .replace(/[“”″]/g, '"')
    .replace(/[‘’′]/g, "'")
    .replace(/[*_~`]{1,3}(?=\S)|(?<=\S)[*_~`]{1,3}(?!\s*\d)/g, (m, at: number, all: string) =>
      /\d\s*$/.test(all.slice(0, at)) && /^\s*\d/.test(all.slice(at + m.length)) ? m : "",
    )
    .replace(/\s*\|\s*/g, "\t")
    .replace(/^[\s\t]*[•●▪◦‣·○■□✓\-–—>]+\s*/, "")
    .replace(/^\s*\d{1,2}\s*(?:[.)ºª°]|-(?=\s))\s*(?=[A-Za-zÀ-ú])/, "")
    .replace(/[ ]+/g, " ")
    .replace(/^\t+|\s+$/g, "")
    .trim();
}

const daysIn = (f: string) => [
  ...new Set([...f.matchAll(DAY)].map((m) => DAY_N[m[1].slice(0, 3)])),
];

const repsText = (r: string) => {
  let t = r.replace(/\s+/g, " ").trim();
  if (/falha|exaustao|max|amrap/.test(t)) return "até a falha";
  const unit = t.match(new RegExp(`${UNIT}$`))?.[0];
  if (unit) t = t.slice(0, -unit.length).trim();
  const nums = t.match(/\d+/g) ?? [];
  // "12/10/8" (ou "12/10", caindo) é uma pirâmide; "8/10" é uma faixa.
  const pyramid = nums.length > 2 || (/[/,]/.test(t) && Number(nums[0]) > Number(nums[1]));
  const text = nums.join(pyramid ? "/" : "–");
  if (!unit) return text;
  return `${text} ${/^(min|')/.test(unit) && unit !== "''" ? "min" : "s"}`;
};

const restText = (n: string, unit = "", extra = "") => {
  const nums = (n.match(/\d+/g) ?? []).map(Number);
  const min = unit ? /^min|^'$/.test(unit) : Math.max(...nums) < 10;
  if (extra) return `${nums[0] * 60 + Number(extra)} s`;
  return `${nums.join("–")} ${min ? "min" : "s"}`;
};

type Dose = { sets: number | null; reps: string | null; at: number; end: number };

/** Séries e repetições da linha, e onde estão. */
function dose(f: string): Dose | null {
  for (const re of [SETS_X, SETS_OF]) {
    const m = f.match(re);
    if (m)
      return {
        sets: Number(m[1]),
        reps: repsText(m[2]),
        at: m.index!,
        end: m.index! + m[0].length,
      };
  }
  const s = f.match(SETS_WORD) ?? f.match(SETS_ONLY);
  const r = f.match(REPS_WORD) ?? f.match(REPS_ONLY);
  if (s || r) {
    const xs = [s, r].filter((x) => x != null);
    return {
      sets: s ? Number(s[1]) : null,
      reps: r ? repsText(r[1]) : null,
      at: Math.min(...xs.map((x) => x.index!)),
      end: Math.max(...xs.map((x) => x.index! + x[0].length)),
    };
  }
  const p = f.match(PYRAMID);
  if (p) {
    const nums = p[0].match(/\d+/g)!;
    return { sets: nums.length, reps: nums.join("/"), at: p.index!, end: p.index! + p[0].length };
  }
  // Colunas que perderam os separadores: "Supino reto 4 10 60". No "Leg press 45 4 12", o 45 é nome.
  const cols = /(?<=[a-z)°º\d]\s)(\d{1,2})\s+(\d{1,3}(?:\s*(?:-|–|a)\s*\d{1,3})?)(?=\s|$)/g;
  for (let c = cols.exec(f); c; c = cols.exec(f)) {
    if (Number(c[1]) <= 10)
      return { sets: Number(c[1]), reps: repsText(c[2]), at: c.index, end: c.index + c[0].length };
    cols.lastIndex = c.index + 1;
  }
  const t = f.match(TIME);
  if (t && !/descans|interval|pausa/.test(f.slice(0, t.index)))
    return { sets: 1, reps: repsText(t[0]), at: t.index!, end: t.index! + t[0].length };
  return null;
}

type Parsed = Omit<ReadExercise, "match" | "group" | "raw">;

/** Uma linha (ou metade de um bi-set) em nome, séries, repetições, carga, descanso e observação. */
function readLine(line: string): Parsed {
  let text = line.replace(/\t+/g, " ");
  const cut = (at: number, end: number) => {
    text = `${text.slice(0, at)}\u0001${text.slice(end)}`;
  };
  const out: Parsed = { name: "", sets: null, reps: null };

  const kg = flat(text).match(LOAD);
  if (kg) {
    const n = Number(kg[1].replace(",", "."));
    if (n > 0 && n <= 500) out.kg = n;
    cut(kg.index!, kg.index! + kg[0].length);
  }
  const rest = flat(text).match(REST_WORD);
  if (rest) {
    out.rest = restText(rest[1], rest[2], rest[3]);
    cut(rest.index!, rest.index! + rest[0].length);
  }
  const d = dose(flat(text));
  if (d) {
    out.sets = d.sets;
    out.reps = d.reps;
    cut(d.at, d.end);
    if (!out.rest) {
      const b = flat(text).match(REST_BARE);
      if (b && b.index! >= d.at) {
        out.rest = restText(b[1], b[2], b[3]);
        cut(b.index!, b.index! + b[0].length);
      }
    }
  }
  const side = flat(text).match(SIDE);
  if (side) {
    if (out.reps && !/falha/.test(out.reps)) out.reps += " por lado";
    cut(side.index!, side.index! + side[0].length);
  }

  // O nome é o primeiro pedaço com letras; o resto é observação.
  const parts = text
    .split("\u0001")
    .map(tidy)
    .filter((p) => /[a-zà-ú]{2}/i.test(p));
  let name = parts.shift() ?? "";
  const notes = parts;
  const paren = name.match(/\(([^)]*)\)?/);
  if (paren) {
    const without = tidy(name.replace(paren[0], " "));
    const inside = tidy(paren[1]);
    if (without && inside) {
      // "(triângulo)" pode fazer parte do nome; "(drop-set na última)" é observação.
      if (matchExercise(`${without} ${inside}`)?.sure) name = `${without} (${inside})`;
      else {
        name = without;
        notes.unshift(inside);
      }
    }
  }
  // "Abdômen: prancha", "Cardio: esteira": o começo é só o grupo.
  const own = tidy(name.replace(/^[^:]{3,20}:\s*/, ""));
  if (own !== name && matchExercise(own)) name = own;
  // "Cardio: 5x1 min corrida": o nome de verdade veio depois.
  if (!matchExercise(name) && notes[0] && matchExercise(notes[0])) name = notes.shift()!;
  out.name = cap(name).slice(0, 60);
  const note = notes
    .map((n) => tidy(n.replace(/^\(|\)$/g, "")))
    .filter((n) => /[a-zà-ú]{3}/i.test(n) && !/^(reps?|repeti|series?|kg)\b/i.test(flat(n)))
    .join(". ");
  if (note) out.note = cap(note).slice(0, 140);
  return out;
}

const finish = (raw: string, p: Parsed): ReadExercise => ({
  raw,
  ...p,
  match: matchExercise(p.name),
  group: guessGroup(p.name),
});

/** "Rosca direta 3x12 + tríceps corda": dois exercícios feitos em sequência. */
function readExercises(line: string): ReadExercise[] {
  const halves = line.split(/\s\+\s|\s\/\s(?=[A-Za-zÀ-ú]{3})/).map((x) => x.trim());
  if (halves.length > 1 && halves.length <= 4) {
    const xs = halves.map((h) => readLine(h));
    const real = xs.every((x) => matchExercise(x.name) || (x.name.length > 3 && x.sets != null));
    if (real) {
      const base = xs.find((x) => x.sets != null);
      return xs.map((x, i) => {
        const other = xs.filter((_, n) => n !== i).map((o) => o.name);
        return finish(line, {
          ...x,
          sets: x.sets ?? base?.sets ?? null,
          reps: x.reps ?? base?.reps ?? null,
          ...((x.rest ?? base?.rest) ? { rest: x.rest ?? base?.rest } : {}),
          note: [`Em sequência com ${other.join(" e ")}`, x.note]
            .filter(Boolean)
            .join(". ")
            .slice(0, 140),
        });
      });
    }
  }
  return [finish(line, readLine(line))];
}

type Columns = Partial<Record<"name" | "sets" | "reps" | "kg" | "rest" | "note", number>>;
const HEADS: [keyof Columns, RegExp][] = [
  ["name", /exercicio|movimento/],
  ["sets", /serie|sets?/],
  ["reps", /repet|reps?/],
  ["kg", /carga|peso|kg/],
  ["rest", /descanso|intervalo|pausa/],
  ["note", /obs|tecnica|metodo|nota/],
];
/** Cabeçalho de tabela: diz o que é cada coluna. */
function columnsOf(cells: string[]): Columns | null {
  const out: Columns = {};
  cells.forEach((c, i) => {
    const hit = HEADS.find(([k, re]) => out[k] == null && re.test(flat(c)));
    if (hit) out[hit[0]] = i;
  });
  return out.name != null && (out.sets != null || out.reps != null) ? out : null;
}
function fromCells(cells: string[], c: Columns): string {
  const get = (k: keyof Columns) => (c[k] != null ? (cells[c[k]!] ?? "").trim() : "");
  const [sets, reps, kg, rest] = [get("sets"), get("reps"), get("kg"), get("rest")];
  const bare = /^\d[\d\s.,a–-]*$/;
  return [
    get("name"),
    /x/i.test(sets) || !sets ? sets : `${sets.match(/\d+/)?.[0] ?? ""}x`,
    /x/i.test(sets) ? "" : reps,
    bare.test(kg) ? `${kg}kg` : kg,
    rest && `descanso ${rest}`,
    get("note"),
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/x (?=\d)/, "x")
    .replace(/^(.*\d)x (?!\d)/, "$1 series ");
}

export function parseWorkoutText(input: string): ReadPlan {
  const sheets: ReadSheet[] = [];
  const ignored: string[] = [];
  let cur: ReadSheet | null = null;
  let cols: Columns | null = null;
  let hint: MuscleGroup | null = null;

  const lines = input.slice(0, MAX_TEXT).split(/\r?\n/).map(clean).filter(Boolean);
  /** Só "4x10", sem nome: as séries do exercício da linha de cima. */
  const onlyDose = (line = "") => {
    const x = readLine(line);
    return !/[a-z]{3}/.test(flat(x.name)) && (x.sets != null || x.reps != null);
  };
  const headOf = (line: string, next?: string) => {
    const f = flat(line);
    if (dose(f.replace(LABEL, ""))) return null;
    const label = f.match(LABEL);
    if (label)
      return {
        kind: "label" as const,
        id: label[1] ?? label[2],
        rest: line.slice(label[0].length),
      };
    const days = daysIn(f);
    if (
      days.length &&
      /^(?:segunda|terca|quarta|quinta|sexta|sabado|domingo|seg|ter|qua|qui|sex|sab|dom)\b/.test(f)
    )
      return { kind: "day" as const, id: "", rest: line.replace(DAYS_HEAD, "") };
    const letter = f.match(LETTER);
    // "A - Peito" abre uma ficha; "A) Supino reto" é só um item de lista.
    if (letter && !matchExercise(line.slice(letter[0].length))?.sure)
      return { kind: "label" as const, id: letter[1], rest: line.slice(letter[0].length) };
    // Com as séries na linha de baixo, é um exercício ("Leg press", depois "4x12").
    if (onlyDose(next)) return null;
    if (SPLIT_WORD.test(f) && !NOT_SPLIT.test(f) && !matchExercise(line)?.sure)
      return { kind: "split" as const, id: "", rest: line };
    if (!f.replace(ONLY_GROUPS, "").replace(/[^a-z0-9]/g, "") && groupsIn(f).length)
      return { kind: "groups" as const, id: "", rest: line };
    return null;
  };
  // Com "Treino A" ou dias da semana no texto, uma linha só com "Peito" é um subtítulo.
  const strong = lines.some((l) => ["label", "day"].includes(headOf(l)?.kind ?? ""));

  const open = (name: string, title: string, days: number[]) => {
    cur = { name: name.slice(0, 30), title: title.slice(0, 60), days, exercises: [], heads: [] };
    sheets.push(cur);
    hint = groupsIn(title)[0] ?? null;
  };

  // Um subtítulo ("Panturrilha") sem exercício embaixo não separou nada: volta como não usado.
  let subtitle: string | null = null;
  const dropSubtitle = () => {
    if (subtitle) ignored.push(subtitle);
    subtitle = null;
  };

  for (const [at, line] of lines.entries()) {
    const f = flat(line);
    const cells = line.split("\t").map((c) => c.trim());
    if (cells.length > 1) {
      const head = columnsOf(cells);
      if (head) {
        cols = head;
        continue;
      }
    }
    const h = headOf(line, lines[at + 1]);
    // "Quarta: descanso" não abre ficha.
    if (h?.kind === "day" && /^(?:descanso|off|folga|livre)\b/.test(flat(h.rest))) {
      dropSubtitle();
      ignored.push(line);
      continue;
    }
    if (h) {
      dropSubtitle();
      const now = cur as ReadSheet | null;
      const title = tidy(
        h.rest
          .replace(/\(([^)]*)\)/g, (m, x: string) => (daysIn(flat(x)).length ? "" : m))
          .replace(/\t/g, " "),
      );
      if (h.kind === "groups" && strong) {
        // Logo abaixo de "Treino A": completa o título. No meio da ficha: grupo dos próximos.
        if (now && !now.exercises.length && now.title === now.name)
          now.title = `${now.name}: ${line}`.slice(0, 60);
        else if (!now) open(line, line, []);
        if (now?.exercises.length) subtitle = line;
        else cur!.heads.push(line);
        hint = groupsIn(line)[0] ?? hint;
        continue;
      }
      const days = daysIn(f);
      // "Segunda-feira" seguido de "Treino A" é a mesma ficha.
      if (
        now &&
        !now.exercises.length &&
        (h.kind === "label" || h.kind === "split" || h.kind === "groups")
      ) {
        const label = h.kind === "label" ? `Treino ${h.id.toUpperCase()}` : cap(line);
        now.days = [...new Set([...now.days, ...days])];
        now.title = [label, title]
          .filter((x, i, a) => x && a.indexOf(x) === i)
          .join(": ")
          .slice(0, 60);
        now.name = label.slice(0, 30);
        now.heads.push(line);
        hint = groupsIn(line)[0] ?? hint;
        continue;
      }
      if (h.kind === "label") {
        const name = `Treino ${h.id.toUpperCase()}`;
        open(name, title ? `${name}: ${title}` : name, days);
      } else if (h.kind === "day") {
        const name = title || cap(line.split(/[-–—:]/)[0].trim());
        open(name, name, days);
      } else open(cap(line), cap(line), days);
      cur!.heads.push(line);
      continue;
    }
    if (SKIP.test(f)) {
      ignored.push(line.replace(/\t/g, " "));
      continue;
    }

    const now = cur as ReadSheet | null;
    const last = now?.exercises.at(-1);
    const source = cols && cells.length > 1 ? fromCells(cells, cols) : line;
    const xs = readExercises(source).map((x) => ({ ...x, raw: line.replace(/\t+/g, " · ") }));
    const one = xs[0];
    const bare = !/[a-z]{3}/.test(flat(one.name)) || EVERY.test(flat(one.name));
    if (bare) {
      // Só "4x10": é do exercício de cima, ou de todos os que ficaram sem séries.
      const every = EVERY.test(f) || EVERY.test(flat(one.name));
      const to = (now?.exercises ?? []).filter((e) => e.sets == null && (every || e === last));
      if (!to.length || (one.sets == null && one.reps == null))
        ignored.push(line.replace(/\t/g, " "));
      for (const e of to) {
        e.sets = one.sets;
        e.reps = one.reps;
        e.rest ??= one.rest;
        e.kg ??= one.kg;
        if (!every) e.raw += ` · ${line}`;
      }
      continue;
    }
    // Sem séries, só entra se for um exercício conhecido: pode ser um recado qualquer.
    const known = xs.filter((x) => x.sets != null || x.reps != null || x.match);
    if (
      !known.length ||
      (one.sets == null && one.reps == null && !one.match!.sure && f.split(" ").length > 6)
    ) {
      ignored.push(line.replace(/\t/g, " "));
      continue;
    }
    if (!now) open("Treino A", "Treino A", []);
    if (subtitle) cur!.heads.push(subtitle);
    subtitle = null;
    for (const x of known) cur!.exercises.push({ ...x, group: x.group ?? hint });
  }
  dropSubtitle();
  for (const s of sheets) if (!s.exercises.length) ignored.push(...s.heads);
  return { sheets: sheets.filter((s) => s.exercises.length), ignored };
}

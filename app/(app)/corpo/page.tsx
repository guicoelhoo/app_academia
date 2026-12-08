"use client";
// Composição corporal (bioimpedância): última medição, evolução mês a mês, gordura e músculo por
// região com a diferença esquerda × direita, todos os valores e o histórico.
import { useRouter } from "next/navigation";
import { Fragment, useRef, useState, type FormEvent } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { GhostWave, LineChart } from "@/components/charts";
import { SegmentFigure } from "@/components/SegmentFigure";
import { toast } from "@/components/Toast";
import { Icon } from "@/components/ui/Icon";
import { Button, Card, SectionTitle, cx } from "@/components/ui/primitives";
import {
  METRICS,
  REGIONS,
  REGION_NAME,
  asymmetry,
  scanDelta,
  sortScans,
  type BodyScan,
  type Region,
  type ScanMetric,
} from "@/domain/bodyScan";
import { diffDays } from "@/domain/dates";
import { fmt, fmtLong, nf, parseNumber } from "@/domain/format";
import { ReportImageError, readUniqueHealthReport } from "@/lib/ocr/uniqueHealth";
import { useTraining, type Training } from "@/store/useTraining";

export default function Corpo() {
  const t = useTraining();
  if (!t)
    return (
      <div className="grid gap-5 pt-4" aria-busy="true" aria-label="Carregando">
        <div className="h-14 rounded-full bg-card" />
        <div className="h-40 rounded-card bg-card" />
        <div className="h-56 rounded-card bg-card" />
      </div>
    );
  return <CorpoView t={t} />;
}

const CHART: { key: ScanMetric; label: string }[] = [
  { key: "fat", label: "Gordura" },
  { key: "muscle", label: "Músculo" },
  { key: "weight", label: "Peso" },
  { key: "visceral", label: "Visceral" },
];

function CorpoView({ t }: { t: Training }) {
  const router = useRouter();
  const scans = sortScans(Object.values(t.logs.scans));
  const last = scans.at(-1);
  const prev = scans.at(-2);
  const [editing, setEditing] = useState<BodyScan | "new" | null>(null);

  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-[52px_1fr_52px] items-center pt-[calc(var(--safe-t)+8px)]">
        <button
          className="press grid size-[52px] place-items-center rounded-full border border-line-2"
          onClick={() => (window.history.length > 1 ? router.back() : router.push("/perfil"))}
          aria-label="Voltar"
        >
          <Icon name="back" />
        </button>
        <h1 className="text-center text-[26px]">Composição corporal</h1>
        <button
          className="press grid size-[52px] place-items-center rounded-full border border-line-2"
          onClick={() => setEditing("new")}
          aria-label="Nova medição"
        >
          <Icon name="plus" />
        </button>
      </div>

      {last ? (
        <>
          <Latest last={last} prev={prev} />
          <Trend scans={scans} />
          <Segments last={last} />
          <AllValues last={last} prev={prev} />
          <History scans={scans} onOpen={setEditing} />
        </>
      ) : (
        <Card>
          <h2 className="text-xl">Nenhuma medição ainda</h2>
          <p className="text-mute">
            Registre aqui o relatório da balança de bioimpedância, uma vez por mês. O app mostra a
            evolução de gordura e músculo e a diferença entre os lados do corpo.
          </p>
          <Button variant="primary" block onClick={() => setEditing("new")}>
            <Icon name="plus" size={20} /> Adicionar medição
          </Button>
        </Card>
      )}

      <p className="text-[13px] text-mute">
        Meça sempre nas mesmas condições: de manhã, em jejum, depois do banheiro. A bioimpedância
        varia com a hidratação, então vale mais a tendência do que uma medição isolada.
      </p>

      <BottomSheet
        open={editing != null}
        onClose={() => setEditing(null)}
        title={
          editing === "new" ? "Nova medição" : editing ? `Medição de ${fmt(editing.date)}` : ""
        }
      >
        {editing ? (
          <ScanForm
            t={t}
            initial={editing === "new" ? null : editing}
            prev={last}
            onDone={() => setEditing(null)}
          />
        ) : null}
      </BottomSheet>
    </div>
  );
}

const signed = (v: number, d = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${nf(Math.abs(v), d)}`;

function Latest({ last, prev }: { last: BodyScan; prev?: BodyScan }) {
  const d = prev ? scanDelta(prev, last) : {};
  const items: {
    label: string;
    value?: number | null;
    unit: string;
    delta?: number;
    pct?: number | null;
  }[] = [
    { label: "Gordura", value: last.fat, unit: "kg", delta: d.fat, pct: last.fatPct },
    { label: "Músculo", value: last.muscle, unit: "kg", delta: d.muscle },
    { label: "Peso", value: last.weight, unit: "kg", delta: d.weight },
  ];
  return (
    <Card>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-xl">Última medição</h2>
        <small className="text-sm font-semibold text-mute">{fmtLong(last.date)}</small>
      </div>
      <dl className="grid grid-cols-3 gap-3">
        {items.map((x) => (
          <div key={x.label} className="grid content-start gap-0.5">
            <dt className="text-[13px] font-semibold text-mute">{x.label}</dt>
            <dd className="display text-[34px] tabular-nums">
              {x.value != null ? nf(x.value, 1) : "—"}
              <small className="ml-1 text-sm font-semibold text-ink-2">{x.unit}</small>
            </dd>
            {x.pct != null ? (
              <dd className="text-[13px] font-semibold text-ink-2 tabular-nums">
                {nf(x.pct, 1)}% do peso
              </dd>
            ) : null}
            {x.delta != null ? (
              <dd className="text-[13px] font-semibold text-ink-2 tabular-nums">
                {signed(x.delta)} kg
              </dd>
            ) : null}
          </div>
        ))}
      </dl>
      <p className="text-[13px] text-mute">
        {prev
          ? `vs ${fmt(prev.date)}, ${diffDays(prev.date, last.date)} dias antes`
          : "A comparação aparece a partir da 2ª medição"}
      </p>
    </Card>
  );
}

function Trend({ scans }: { scans: BodyScan[] }) {
  const [key, setKey] = useState<ScanMetric>("fat");
  const pts = scans
    .filter((s) => s[key] != null)
    .map((s) => ({ x: diffDays(scans[0].date, s.date), y: Number(s[key]) }));
  const xMax = Math.max(1, diffDays(scans[0].date, scans.at(-1)!.date));
  const unit = METRICS.find((m) => m.key === key)!.unit;
  return (
    <section className="grid gap-3">
      <SectionTitle title="Evolução" size="md" aside={`${scans.length} medições`} />
      <div className="grid grid-cols-4 gap-1 rounded-full border border-line p-1" role="group">
        {CHART.map((c) => (
          <button
            key={c.key}
            aria-pressed={key === c.key}
            onClick={() => setKey(c.key)}
            className={cx(
              "press h-10 rounded-full text-[15px] font-bold",
              key === c.key ? "bg-card-3 text-ink" : "text-ink-2",
            )}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="relative h-[180px]">
        {pts.length > 1 ? (
          <LineChart pts={pts} H={180} xMax={xMax} fill />
        ) : (
          <>
            <GhostWave W={340} H={180} stroke={2} />
            <div className="absolute inset-0 grid place-content-center gap-1 text-center">
              {pts.length ? (
                <b className="display text-[40px] text-acc">
                  {nf(pts[0].y, 1)} {unit}
                </b>
              ) : null}
              <span className="text-mute">A curva aparece a partir da 2ª medição</span>
            </div>
          </>
        )}
      </div>
      {pts.length > 1 ? (
        <div className="flex justify-between text-xs font-semibold text-mute">
          <span>{fmt(scans[0].date)}</span>
          <span>{fmt(scans.at(-1)!.date)}</span>
        </div>
      ) : null}
    </section>
  );
}

function Segments({ last }: { last: BodyScan }) {
  const [tissue, setTissue] = useState<"muscle" | "fat">("muscle");
  const seg = last.segments?.[tissue];
  if (!last.segments?.fat && !last.segments?.muscle) return null;
  const asym = asymmetry(seg);
  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl">Por região</h2>
        <div className="grid grid-cols-2 gap-1 rounded-full border border-line p-1" role="group">
          {(["muscle", "fat"] as const).map((k) => (
            <button
              key={k}
              aria-pressed={tissue === k}
              onClick={() => setTissue(k)}
              className={cx(
                "press h-9 rounded-full px-3.5 text-sm font-bold",
                tissue === k ? "bg-card-3 text-ink" : "text-ink-2",
              )}
            >
              {k === "muscle" ? "Músculo" : "Gordura"}
            </button>
          ))}
        </div>
      </div>
      <SegmentFigure values={seg ?? {}} highlight={highlightOf(asym)} />
      {asym.length ? (
        <ul className="grid gap-2">
          {asym.map((a) => (
            <li
              key={a.pair}
              className="rounded-[14px] bg-card-2 px-3.5 py-3 text-[15px] tabular-nums"
            >
              {a.bigger ? (
                <>
                  <b>
                    {a.pair === "braços"
                      ? `Braço ${a.bigger === "esquerda" ? "esquerdo" : "direito"}`
                      : `Perna ${a.bigger}`}
                  </b>{" "}
                  <span className="text-ink-2">
                    com +{nf(Math.abs(a.right - a.left), 1)} kg ({nf(a.pct, 1)}%)
                  </span>
                </>
              ) : (
                <>
                  <b>{a.pair === "braços" ? "Braços" : "Pernas"}</b>{" "}
                  <span className="text-ink-2">iguais</span>
                </>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}

/** Regiões do lado maior quando a diferença entre os lados passa de 5%. */
function highlightOf(asym: ReturnType<typeof asymmetry>): Region[] {
  const side = (pair: string, bigger: string): Region =>
    pair === "braços" ? (bigger === "esquerda" ? "la" : "ra") : bigger === "esquerda" ? "ll" : "rl";
  return asym.filter((a) => a.bigger && a.pct >= 5).map((a) => side(a.pair, a.bigger!));
}

function AllValues({ last, prev }: { last: BodyScan; prev?: BodyScan }) {
  const d = prev ? scanDelta(prev, last) : {};
  // Gordura em kg e em % numa linha só.
  const rows = METRICS.filter((m) => m.key !== "fatPct" && last[m.key] != null);
  return (
    <Card>
      <SectionTitle
        title="Todos os valores"
        size="md"
        aside={prev ? `vs ${fmt(prev.date)}` : undefined}
      />
      <dl className="grid">
        {rows.map((m) => (
          <div
            key={m.key + m.unit}
            className="grid grid-cols-[1fr_auto_64px] items-baseline gap-3 border-b border-line py-2.5 last:border-0"
          >
            <dt className="text-[15px] text-ink-2">{m.label}</dt>
            <dd className="text-[15px] font-bold tabular-nums">
              {nf(Number(last[m.key]), m.digits)}
              {m.unit ? ` ${m.unit}` : ""}
              {m.key === "fat" && last.fatPct != null ? ` · ${nf(last.fatPct, 1)}%` : ""}
            </dd>
            <dd className="text-right text-[13px] font-semibold text-mute tabular-nums">
              {d[m.key] != null ? signed(d[m.key]!, m.digits) : ""}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function History({ scans, onOpen }: { scans: BodyScan[]; onOpen: (s: BodyScan) => void }) {
  return (
    <section className="grid gap-3">
      <SectionTitle title="Histórico" size="md" />
      <ul className="grid gap-2">
        {[...scans].reverse().map((s) => (
          <li key={s.date}>
            <button
              onClick={() => onOpen(s)}
              className="press grid w-full grid-cols-[1fr_auto_auto] items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-left"
            >
              <span className="font-semibold">{fmtLong(s.date)}</span>
              <span className="text-sm text-ink-2 tabular-nums">
                {nf(s.weight, 1)} kg{s.fatPct != null ? ` · ${nf(s.fatPct, 1)}%` : ""}
              </span>
              <Icon name="right" size={18} className="text-mute" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------- formulário
const inputCls =
  "h-[48px] w-full rounded-[12px] border border-line-2 bg-card px-3 text-base text-ink tabular-nums outline-none focus:border-acc";
/** Campo que a leitura da imagem pediu para conferir. */
const reviewCls = "border-warn bg-warn-soft";

type FormState = Record<string, string>;
const MAIN: ScanMetric[] = ["weight", "fat", "fatPct", "muscle"];
const MORE: ScanMetric[] = [
  "fatFree",
  "water",
  "protein",
  "mineral",
  "visceral",
  "subcut",
  "bmr",
  "bmi",
];

function toForm(s: BodyScan | null): FormState {
  const f: FormState = { date: s?.date ?? "" };
  if (!s) return f;
  // Como foi medido (81,05 continua 81,05) e sem separador de milhar: "1.650" voltaria como
  // 1,65 ao salvar, porque o ponto é lido como decimal.
  for (const m of METRICS)
    if (s[m.key] != null)
      f[m.key] = String(Math.round(Number(s[m.key]) * 100) / 100).replace(".", ",");
  for (const tissue of ["fat", "muscle"] as const)
    for (const r of REGIONS) {
      const v = s.segments?.[tissue]?.[r];
      if (v != null) f[`${tissue}.${r}`] = nf(v, 1);
    }
  return f;
}

function ScanForm({
  t,
  initial,
  prev,
  onDone,
}: {
  t: Training;
  initial: BodyScan | null;
  prev?: BodyScan;
  onDone: () => void;
}) {
  const [f, setF] = useState<FormState>(() => ({
    ...toForm(initial),
    date: initial?.date ?? t.today,
  }));
  const [err, setErr] = useState("");
  // Leitura da imagem do relatório: progresso (0–1) e campos para conferir.
  const [reading, setReading] = useState<number | null>(null);
  const [review, setReview] = useState<Set<string>>(new Set());
  const [readNote, setReadNote] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (k: string, v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    if (review.has(k)) setReview((r) => new Set([...r].filter((x) => x !== k)));
  };

  async function importImage(file: File) {
    setErr("");
    setReadNote("");
    setReading(0);
    try {
      const r = await readUniqueHealthReport(file, t.today, setReading);
      setF({ ...toForm({ weight: 0, ...r.scan, date: "" } as BodyScan), date: r.date ?? t.today });
      if (r.scan.weight == null) setF((x) => ({ ...x, weight: "" }));
      setReview(new Set(r.review));
      setReadNote(
        r.review.length
          ? `Leitura pronta. Confira ${r.review.length === 1 ? "o campo marcado" : `os ${r.review.length} campos marcados`} antes de salvar.`
          : "Leitura pronta. Confira os números antes de salvar.",
      );
    } catch (e) {
      setErr(
        e instanceof ReportImageError
          ? e.message
          : "Não deu para ler a imagem agora. Confira a internet (na primeira vez o leitor é baixado) ou preencha à mão.",
      );
    } finally {
      setReading(null);
    }
  }
  const hint = (k: string) => {
    const p = toForm(prev ?? null)[k];
    return p ? `antes ${p}` : "";
  };
  const field = (k: string, label: string, unit?: string) => (
    <label key={k} className="grid gap-1 text-[13px] font-semibold text-ink-2">
      <span>
        {label}
        {unit ? <span className="text-mute"> ({unit})</span> : null}
      </span>
      <input
        className={cx(inputCls, review.has(k) && reviewCls)}
        inputMode="decimal"
        value={f[k] ?? ""}
        placeholder={initial ? "" : hint(k)}
        onChange={(e) => set(k, e.target.value.replace(/[^0-9.,]/g, "").slice(0, 7))}
      />
    </label>
  );
  const metric = (k: ScanMetric) => {
    const m = METRICS.find((x) => x.key === k)!;
    return field(k, m.label, m.unit || undefined);
  };

  function save(e: FormEvent) {
    e.preventDefault();
    const n = (k: string) => (f[k] ? parseNumber(f[k]) : null);
    const weight = n("weight");
    if (!f.date || f.date > t.today) return setErr("Escolha a data da medição (hoje ou antes).");
    if (!weight || weight < 30 || weight > 250) return setErr("Digite o peso em kg, ex.: 81,55");
    const segments: BodyScan["segments"] = {};
    for (const tissue of ["fat", "muscle"] as const) {
      const vals: Partial<Record<Region, number>> = {};
      for (const r of REGIONS) {
        const v = n(`${tissue}.${r}`);
        if (v != null) vals[r] = v;
      }
      if (Object.keys(vals).length) segments[tissue] = vals;
    }
    const scan: BodyScan = {
      date: f.date,
      weight,
      segments: Object.keys(segments).length ? segments : null,
    };
    for (const m of METRICS) if (m.key !== "weight") Object.assign(scan, { [m.key]: n(m.key) });
    if (initial && initial.date !== scan.date) t.logs.removeScan(initial.date);
    t.logs.saveScan(scan);
    onDone();
    toast("Medição salva.");
  }

  return (
    <form className="grid gap-4" onSubmit={save}>
      {!initial ? (
        <div className="grid gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void importImage(file);
            }}
          />
          <Button block disabled={reading != null} onClick={() => fileRef.current?.click()}>
            <Icon name="cam" size={20} />
            {reading != null
              ? `Lendo o relatório… ${Math.round(reading * 100)}%`
              : "Importar imagem do Unique Health"}
          </Button>
          {reading != null ? (
            <span className="h-1 overflow-hidden rounded-full bg-card-3" aria-hidden="true">
              <i
                className="block h-full rounded-full bg-acc transition-[width]"
                style={{ width: `${reading * 100}%` }}
              />
            </span>
          ) : null}
          <p className="text-[13px] text-mute" role="status">
            {readNote ||
              "Use o relatório completo exportado pelo app (“Human body composition analysis report”). A imagem é lida no próprio celular."}
          </p>
        </div>
      ) : null}
      <label className="grid gap-1 text-[13px] font-semibold text-ink-2">
        Data da medição
        <input
          type="date"
          className={cx(inputCls, review.has("date") && reviewCls)}
          value={f.date}
          max={t.today}
          onChange={(e) => set("date", e.target.value)}
          required
        />
      </label>
      <fieldset className="grid grid-cols-2 gap-3">
        <legend className="mb-2 text-sm font-bold">Principal</legend>
        {MAIN.map(metric)}
      </fieldset>
      <fieldset className="grid grid-cols-[1fr_88px_88px] items-center gap-2">
        <legend className="mb-2 text-sm font-bold">Por região (kg)</legend>
        <span />
        <span className="text-center text-[13px] font-semibold text-mute">Músculo</span>
        <span className="text-center text-[13px] font-semibold text-mute">Gordura</span>
        {REGIONS.map((r) => (
          <Fragment key={r}>
            <span className="text-sm font-semibold text-ink-2">{REGION_NAME[r]}</span>
            {(["muscle", "fat"] as const).map((tissue) => (
              <input
                key={tissue}
                className={cx(inputCls, "text-center", review.has(`${tissue}.${r}`) && reviewCls)}
                inputMode="decimal"
                aria-label={`${tissue === "muscle" ? "Músculo" : "Gordura"}: ${REGION_NAME[r]}`}
                value={f[`${tissue}.${r}`] ?? ""}
                placeholder={initial ? "" : (toForm(prev ?? null)[`${tissue}.${r}`] ?? "")}
                onChange={(e) =>
                  set(`${tissue}.${r}`, e.target.value.replace(/[^0-9.,]/g, "").slice(0, 7))
                }
              />
            ))}
          </Fragment>
        ))}
      </fieldset>
      <details className="group" open={MORE.some((k) => review.has(k)) || undefined}>
        <summary className="flex cursor-pointer list-none items-center justify-between py-1 text-sm font-bold">
          Mais valores
          <Icon
            name="down"
            size={18}
            className="text-mute transition-transform group-open:rotate-180"
          />
        </summary>
        <div className="mt-3 grid grid-cols-2 gap-3">{MORE.map(metric)}</div>
      </details>
      {err ? <p className="text-sm text-warn">{err}</p> : null}
      <Button type="submit" variant="primary" block>
        Salvar medição
      </Button>
      {initial ? (
        <Button
          variant="danger"
          block
          onClick={() => {
            t.logs.removeScan(initial.date);
            onDone();
            toast("Medição apagada.");
          }}
        >
          Apagar medição
        </Button>
      ) : null}
    </form>
  );
}

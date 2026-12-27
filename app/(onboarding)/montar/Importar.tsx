"use client";
// Importar a própria ficha: a pessoa cola o texto, confere o que o app entendeu e escolhe os dias.
// Tudo é lido aqui no aparelho. O que não for reconhecido aparece para corrigir; nada some calado.
import { useMemo, useState } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { ExerciseThumb } from "@/components/ExerciseArt";
import { Icon } from "@/components/ui/Icon";
import { Button, Fold, cx } from "@/components/ui/primitives";
import { resolve, type Plan } from "@/domain/builder/generate";
import { DOW_P } from "@/domain/format";
import { MAX_TEXT, parseWorkoutText } from "@/domain/import/parse";
import {
  planFromImport,
  reviewImport,
  type ImportDraft,
  type ImportRow,
} from "@/domain/import/plan";
import { MUSCLE_GROUPS, type MuscleGroup, type WorkoutCode } from "@/domain/program/schema";
import { AddExercise, Head, IconBtn } from "./parts";

const EXAMPLE = `Treino A: Peito e tríceps
Supino reto 4x10
Tríceps na corda 3x12

Treino B: Pernas
Agachamento livre 4x8
Leg press 3x12`;

export function ImportStep({
  draft,
  setDraft,
  days,
  onBack,
  onDone,
}: {
  draft: ImportDraft;
  setDraft: (d: ImportDraft) => void;
  /** Dias por semana que a pessoa treina, para sugerir a semana. */
  days: number;
  onBack: () => void;
  onDone: (p: Plan) => void;
}) {
  // O texto em edição: as correções só são refeitas se ele mudar de verdade.
  const [text, setText] = useState(draft.text);
  const [err, setErr] = useState("");

  function read() {
    if (!parseWorkoutText(text).sheets.length)
      return setErr(
        "Não achei exercícios nesse texto. Escreva um por linha, com séries e repetições, como “Supino reto 4x10”.",
      );
    setErr("");
    setDraft(
      text === draft.text
        ? { ...draft, reading: true }
        : { text, reading: true, rows: {}, sheets: {} },
    );
    window.scrollTo(0, 0);
  }

  if (draft.reading)
    return (
      <Review
        draft={draft}
        setDraft={setDraft}
        onBack={() => setDraft({ ...draft, reading: false })}
        onDone={onDone}
        days={days}
      />
    );
  return (
    <Head
      title="Importe sua ficha"
      lead="Cole o texto do seu treino: do WhatsApp, do bloco de notas, de uma planilha ou de um PDF."
    >
      <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
        Texto da ficha
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX_TEXT}
          rows={12}
          placeholder={EXAMPLE}
          autoCorrect="off"
          spellCheck={false}
          className="w-full rounded-xl border border-transparent bg-card-2 px-4 py-3 text-base font-normal text-ink outline-none focus:border-acc"
        />
      </label>
      <p className="text-sm text-mute">
        Um exercício por linha. Se a ficha for uma foto, copie o texto dela antes de colar aqui.
      </p>
      {err ? (
        <p role="alert" className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">
          {err}
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-2.5">
        <Button size="lg" onClick={onBack}>
          Voltar
        </Button>
        <Button variant="primary" size="lg" onClick={read} disabled={!text.trim()}>
          Ler ficha
        </Button>
      </div>
    </Head>
  );
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Review({
  draft,
  setDraft,
  days,
  onBack,
  onDone,
}: {
  draft: ImportDraft;
  setDraft: (d: ImportDraft) => void;
  days: number;
  onBack: () => void;
  onDone: (p: Plan) => void;
}) {
  const read = useMemo(() => parseWorkoutText(draft.text), [draft.text]);
  const review = useMemo(() => reviewImport(read, draft), [read, draft]);
  const [open, setOpen] = useState<string | null>(null);
  const total = review.sheets.reduce((a, s) => a + s.rows.length, 0);
  const row = review.sheets.flatMap((s) => s.rows).find((r) => r.id === open);

  const choose = (id: string, c: ImportDraft["rows"][string]) => {
    setDraft({ ...draft, rows: { ...draft.rows, [id]: c } });
    setOpen(null);
  };
  const editSheet = (id: string, c: ImportDraft["sheets"][string]) =>
    setDraft({ ...draft, sheets: { ...draft.sheets, [id]: { ...draft.sheets[id], ...c } } });

  const removed = [...Object.values(draft.rows), ...Object.values(draft.sheets)].some((c) => c.off);
  const restore = () => {
    const keep = <T extends { off?: boolean }>(xs: Record<string, T>) =>
      Object.fromEntries(Object.entries(xs).map(([k, v]) => [k, { ...v, off: undefined }]));
    setDraft({ ...draft, rows: keep(draft.rows), sheets: keep(draft.sheets) });
  };

  return (
    <Head
      title="Confira a ficha"
      lead={`Li ${count(review.sheets.length, "treino", "treinos")} e ${count(total, "exercício", "exercícios")}. Toque em um exercício para corrigir.`}
    >
      {review.toCheck ? (
        <p className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">
          {review.toCheck === 1
            ? "1 exercício não tem nome igual no app e recebeu o mais parecido. Confira o marcado."
            : `${review.toCheck} exercícios não têm nome igual no app e receberam o mais parecido. Confira os marcados.`}
        </p>
      ) : null}

      {review.sheets.map((s) => (
        <section key={s.id} className="grid gap-1" aria-label={s.name}>
          <div className="flex items-center gap-2">
            <input
              value={s.name}
              maxLength={30}
              onChange={(e) => editSheet(s.id, { name: e.target.value })}
              aria-label="Nome da ficha"
              className="h-11 min-w-0 flex-1 rounded-xl border border-transparent bg-card-2 px-3 text-lg font-bold outline-none focus:border-acc"
            />
            <IconBtn label={`Tirar ${s.name}`} onClick={() => editSheet(s.id, { off: true })}>
              <Icon name="close" size={18} />
            </IconBtn>
          </div>
          {s.title !== s.name ? <small className="text-sm text-mute">{s.title}</small> : null}
          <ul className="grid">
            {s.rows.map((r) => (
              <li key={r.id} className="border-t border-line first:border-t-0">
                <Row row={r} onOpen={() => setOpen(r.id)} />
              </li>
            ))}
          </ul>
        </section>
      ))}

      {removed ? (
        <Button size="sm" className="justify-self-start" onClick={restore}>
          Trazer de volta o que tirei
        </Button>
      ) : null}

      {read.ignored.length ? (
        <Fold title={count(read.ignored.length, "linha não usada", "linhas não usadas")}>
          <ul className="grid gap-1 text-sm text-mute">
            {read.ignored.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        </Fold>
      ) : null}

      <p className="text-sm text-mute">
        Sua ficha vale como semana 1. Na 2 entra uma série a mais nos exercícios principais, a 3 é a
        mais pesada e a 4 é mais leve.
      </p>
      {review.problems.length ? (
        <ul role="alert" className="grid gap-1 rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">
          {review.problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      ) : null}
      <div className="grid grid-cols-2 gap-2.5">
        <Button size="lg" onClick={onBack}>
          Mudar o texto
        </Button>
        <Button
          variant="primary"
          size="lg"
          disabled={!total || review.problems.length > 0}
          onClick={() => onDone(planFromImport(review, days))}
        >
          Continuar
        </Button>
      </div>

      <BottomSheet open={!!row} onClose={() => setOpen(null)} title="Qual é este exercício?">
        {row ? <Fix key={row.id} row={row} onPick={(c) => choose(row.id, c)} /> : null}
      </BottomSheet>
    </Head>
  );
}

function Row({ row, onOpen }: { row: ImportRow; onOpen: () => void }) {
  const x = row.exercise ? resolve(row.exercise) : null;
  const e = row.exercise;
  const time = x?.cardio && /^[\d–]+$/.test(e!.reps);
  return (
    <button
      onClick={onOpen}
      className="press grid w-full grid-cols-[48px_1fr_auto] items-center gap-3 py-3 text-left"
    >
      {x ? (
        <ExerciseThumb name={x.name} group={x.g} size="sm" />
      ) : (
        <span className="grid size-12 place-items-center rounded-xl bg-card-2 text-lg font-bold text-mute">
          ?
        </span>
      )}
      <span className="grid min-w-0 gap-0.5 leading-tight">
        <b className="text-sm">{x?.name ?? row.read.name}</b>
        {e ? (
          <small className="text-xs text-ink-2">
            {x?.cardio ? (time ? `${e.reps} min` : e.reps) : `${e.sets} × ${e.reps}`}
            {e.rest ? `, descanso ${e.rest}` : ""}
          </small>
        ) : null}
        <small className="text-xs break-words text-mute">Na ficha: {row.read.raw}</small>
        {e?.note ? <small className="text-xs text-mute">{e.note}</small> : null}
        {row.status === "guess" ? (
          <small className="text-xs font-semibold text-warn">Confira: é este mesmo?</small>
        ) : row.status === "own" ? (
          <small className="text-xs text-mute">Fica com o nome da ficha, em {x?.g}</small>
        ) : row.status === "missing" ? (
          <small className="text-xs font-semibold text-warn">Não reconheci. Toque para dizer</small>
        ) : null}
        {row.changes.map((c) => (
          <small key={c} className="text-xs text-warn">
            {c}
          </small>
        ))}
      </span>
      <Icon name="edit" size={18} className="text-mute" />
    </button>
  );
}

/** Corrigir um exercício: confirmar, escolher na biblioteca, manter o nome da ficha ou tirar. */
function Fix({
  row,
  onPick,
}: {
  row: ImportRow;
  onPick: (c: ImportDraft["rows"][string]) => void;
}) {
  const x = row.exercise ? resolve(row.exercise) : null;
  const [g, setG] = useState<MuscleGroup | "">(x?.g ?? row.read.group ?? "");
  return (
    <div className="grid gap-4">
      <p className="text-sm text-mute">Na ficha: {row.read.raw}</p>
      {row.status === "guess" && row.exercise?.key ? (
        <Button variant="primary" block onClick={() => onPick({ key: row.exercise!.key })}>
          É {x!.name}
        </Button>
      ) : null}
      <div className="grid gap-2 border-t border-line pt-4">
        <b className="text-sm">Manter “{row.read.name}”</b>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <select
            value={g}
            onChange={(e) => setG(e.target.value as MuscleGroup)}
            aria-label="Grupo muscular"
            className="h-12 w-full rounded-xl border border-transparent bg-card-2 px-3 text-base"
          >
            <option value="" disabled>
              Grupo muscular
            </option>
            {MUSCLE_GROUPS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
          <Button disabled={!g || row.read.name.length < 2} onClick={() => g && onPick({ own: g })}>
            Manter
          </Button>
        </div>
      </div>
      <div className="grid gap-2 border-t border-line pt-4">
        <b className="text-sm">Ou escolha na biblioteca</b>
        <AddExercise own={false} onAdd={(e) => onPick({ key: e.key })} />
      </div>
      <Button block onClick={() => onPick({ off: true })}>
        Tirar da ficha
      </Button>
    </div>
  );
}

/** Que ficha cai em cada dia. A mesma pode se repetir na semana. */
export function WeekStep({ plan, setPlan }: { plan: Plan; setPlan: (p: Plan) => void }) {
  const out = plan.sessions.filter((s) => !plan.weekPattern.includes(s.code));
  const n = plan.weekPattern.filter(Boolean).length;
  return (
    <Head
      title="Em que dias você treina?"
      lead="Escolha a ficha de cada dia. A mesma pode repetir na semana."
    >
      <ul className="grid">
        {plan.weekPattern.map((c, slot) => (
          <li
            key={slot}
            className="grid grid-cols-[1fr_minmax(0,1.4fr)] items-center gap-3 border-t border-line py-2"
          >
            <span className="font-semibold capitalize">{DOW_P[slot]}</span>
            <select
              value={c ?? ""}
              onChange={(e) =>
                setPlan({
                  ...plan,
                  weekPattern: plan.weekPattern.map((x, i) =>
                    i === slot ? ((e.target.value || null) as WorkoutCode | null) : x,
                  ),
                })
              }
              aria-label={`Ficha de ${DOW_P[slot]}`}
              className={cx(
                "h-12 w-full rounded-xl border border-transparent bg-card-2 px-3 text-base",
                c ? "font-bold" : "text-mute",
              )}
            >
              <option value="">Descanso</option>
              {plan.sessions.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </select>
          </li>
        ))}
      </ul>
      {!n ? (
        <p role="alert" className="text-sm text-warn">
          Escolha ao menos um dia de treino.
        </p>
      ) : out.length ? (
        <p role="status" className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">
          Sem dia na semana: {out.map((s) => s.name).join(", ")}. Assim não entra no seu treino.
        </p>
      ) : null}
    </Head>
  );
}

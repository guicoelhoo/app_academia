"use client";
// Folha "Aquecimento e anilhas": séries de aproximação até a carga do dia e o que pôr de cada lado
// da barra. Só conta; não grava nada no treino.
import { useState } from "react";
import { cx } from "@/components/ui/primitives";
import { parseNumber } from "@/domain/format";
import { BARS, kgText, PLATES, platesFor, type WarmupPlan, warmupSets } from "@/domain/loads";
import { barFor, getWorkoutPrefs, setWorkoutPrefs } from "@/lib/workoutPrefs";

/** Altura de cada anilha no desenho, em px. */
const HEIGHT: Record<number, number> = { 25: 88, 20: 80, 15: 68, 10: 58, 5: 46, 2.5: 36, 1.25: 28 };

export function LoadSheet({
  id,
  name,
  barbell,
  dumbbell,
  initial,
  asked,
}: {
  /** Chave para lembrar a barra deste exercício. */
  id: string;
  name: string;
  barbell: boolean;
  dumbbell: boolean;
  initial: number | null;
  /** Séries leves escritas na ficha para este exercício; sem elas, o padrão. */
  asked: WarmupPlan | null;
}) {
  const [prefs, setPrefs] = useState(getWorkoutPrefs);
  const [raw, setRaw] = useState(initial ? String(initial).replace(".", ",") : "");
  const bar = barFor(prefs, id, name);
  const work = parseNumber(raw) ?? 0;
  const sets = warmupSets(work, barbell ? bar : null, dumbbell ? 1 : 2.5, asked);
  const mount = platesFor(work, bar, prefs.plates);

  return (
    <div className="grid gap-5">
      <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
        Carga da série{barbell ? ", com a barra" : dumbbell ? ", em cada halter" : ""}
        <span className="flex h-[60px] items-center rounded-xl border border-transparent bg-card-2 px-4 focus-within:border-acc">
          <input
            inputMode="decimal"
            value={raw}
            placeholder="0"
            onChange={(e) => setRaw(e.target.value.replace(/[^0-9.,]/g, "").slice(0, 6))}
            className="display w-full bg-transparent text-[36px] outline-none placeholder:text-dim focus-visible:outline-none"
          />
          <span className="font-semibold text-mute">kg</span>
        </span>
      </label>

      {barbell ? (
        <section className="grid gap-3" aria-label="Anilhas">
          <h3 className="text-lg">De cada lado</h3>
          <div
            className="flex h-24 items-center gap-1 overflow-hidden"
            role="img"
            aria-label={
              mount.perSide.length
                ? `Anilhas de cada lado: ${mount.perSide.map(kgText).join(", ")} kg`
                : "Só a barra"
            }
          >
            <i className="h-2 w-8 flex-none rounded-l-full bg-dim" />
            {mount.perSide.map((p, n) => (
              <span
                key={n}
                className={cx(
                  "grid w-9 flex-none place-items-center rounded-md text-xs font-bold tabular-nums",
                  p >= 10 ? "bg-acc text-on-acc" : "bg-ink text-bg",
                )}
                style={{ height: HEIGHT[p] }}
              >
                {kgText(p)}
              </span>
            ))}
            <i className="h-2 flex-1 rounded-r-full bg-dim" />
          </div>
          <p className="text-sm text-mute">
            {!work
              ? "Digite a carga para ver as anilhas."
              : work < bar
                ? `A barra sozinha já pesa ${kgText(bar)} kg.`
                : mount.total === work
                  ? mount.perSide.length
                    ? `${mount.perSide.map(kgText).join(" + ")} de cada lado.`
                    : "Só a barra."
                  : `Com essas anilhas, o mais perto é ${kgText(mount.total)} kg.`}
          </p>
          <Choice
            label="Barra"
            options={BARS.map((b) => ({ id: b.kg, text: b.kg ? `${b.kg} kg` : b.label }))}
            isOn={(kg) => kg === bar}
            onPick={(kg) => setPrefs(setWorkoutPrefs({ bars: { ...prefs.bars, [id]: kg } }))}
          />
          <Choice
            label="Anilhas que a academia tem"
            options={PLATES.map((p) => ({ id: p, text: kgText(p) }))}
            isOn={(p) => prefs.plates.includes(p)}
            onPick={(p) =>
              setPrefs(
                setWorkoutPrefs({
                  plates: prefs.plates.includes(p)
                    ? prefs.plates.filter((x) => x !== p)
                    : [...prefs.plates, p],
                }),
              )
            }
          />
        </section>
      ) : null}

      <section className="grid gap-2" aria-label="Aquecimento">
        <h3 className="text-lg">Aquecimento</h3>
        {sets.length ? (
          <ol className="grid">
            {sets.map((s) => (
              <li
                key={s.label}
                className="grid grid-cols-[1fr_auto] items-center gap-3 border-t border-line py-2.5"
              >
                <span className="grid">
                  <b className="font-semibold tabular-nums">
                    {kgText(s.kg)} kg × {s.reps}
                  </b>
                  {barbell && s.kg > bar ? (
                    <small className="text-xs text-mute">
                      {platesFor(s.kg, bar, prefs.plates).perSide.map(kgText).join(" + ")} de cada
                      lado
                    </small>
                  ) : null}
                </span>
                <span className="text-sm text-mute">{s.label}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-mute">
            {work
              ? "Carga leve: comece direto na primeira série."
              : "Digite a carga para ver as séries."}
          </p>
        )}
        <p className="text-xs text-mute">
          Descanse 1 min entre elas. Não contam como séries do treino.
        </p>
      </section>
    </div>
  );
}

function Choice({
  label,
  options,
  isOn,
  onPick,
}: {
  label: string;
  options: { id: number; text: string }[];
  isOn: (id: number) => boolean;
  onPick: (id: number) => void;
}) {
  return (
    <div className="grid gap-1.5" role="group" aria-label={label}>
      <span className="text-xs font-semibold text-ink-2">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={isOn(o.id)}
            onClick={() => onPick(o.id)}
            className={cx(
              "press min-h-11 min-w-12 rounded-xl border px-3 text-sm font-bold tabular-nums",
              isOn(o.id) ? "border-ink bg-ink text-bg" : "border-line-2 text-ink-2",
            )}
          >
            {o.text}
          </button>
        ))}
      </div>
    </div>
  );
}

"use client";
// Peças do montador usadas também na importação de ficha.
import { useState, type ReactNode } from "react";
import { ExerciseThumb } from "@/components/ExerciseArt";
import { Icon } from "@/components/ui/Icon";
import { cx } from "@/components/ui/primitives";
import type { PlanExercise } from "@/domain/builder/generate";
import { LIBRARY, searchLibrary, type Equip } from "@/domain/builder/library";
import { MUSCLE_GROUPS, type Exercise } from "@/domain/program/schema";

export function Head({
  title,
  lead,
  children,
}: {
  title: string;
  lead?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-4">
      <div className="grid gap-1.5">
        <h1 className="text-[30px]">{title}</h1>
        {lead ? <p className="text-mute">{lead}</p> : null}
      </div>
      {children}
    </div>
  );
}

export function IconBtn({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="press grid size-9 place-items-center rounded-full text-ink-2 disabled:opacity-25"
    >
      {children}
    </button>
  );
}

const GROUPS = MUSCLE_GROUPS.filter((g) => LIBRARY.some((e) => e.g === g));
const EQUIPS: Equip[] = ["barra", "halter", "polia", "máquina", "peso do corpo", "cardio"];

/** Busca na biblioteca. `own`: deixa criar um exercício que não existe nela. */
export function AddExercise({
  onAdd,
  own: canCreate = true,
}: {
  onAdd: (e: PlanExercise) => void;
  own?: boolean;
}) {
  const [q, setQ] = useState("");
  const [g, setG] = useState<Exercise["g"] | null>(null);
  const [own, setOwn] = useState(false);
  const list = searchLibrary(q).filter((e) => !g || e.g === g);

  if (own) return <OwnExercise onAdd={onAdd} onBack={() => setOwn(false)} />;
  return (
    <div className="grid gap-3">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Buscar (ex.: supino, glúteo, polia)"
        aria-label="Buscar exercício"
        className="h-12 w-full rounded-xl border border-transparent bg-card-2 px-4 text-base outline-none focus:border-acc"
      />
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {[null, ...GROUPS].map((x) => (
          <button
            key={x ?? "todos"}
            onClick={() => setG(x)}
            className={cx(
              "press h-9 flex-none rounded-full px-3.5 text-sm font-bold",
              g === x ? "bg-ink text-bg" : "border border-line-2 text-ink-2",
            )}
          >
            {x ?? "Todos"}
          </button>
        ))}
      </div>
      <ul className="grid max-h-[45dvh] gap-1.5 overflow-y-auto">
        {list.map((e) => (
          <li key={e.key}>
            <button
              onClick={() =>
                onAdd({ key: e.key, sets: e.cardio ? 1 : 3, reps: e.cardio ? "15" : "10" })
              }
              className="press grid w-full grid-cols-[48px_1fr_auto] items-center gap-3 border-t border-line py-2.5 text-left"
            >
              <ExerciseThumb name={e.name} group={e.g} size="sm" />
              <span>
                <b className="text-sm">{e.name}</b>
                <small className="block text-xs text-mute">
                  {e.g} · {e.equip}
                </small>
              </span>
              <Icon name="plus" size={18} className="text-mute" />
            </button>
          </li>
        ))}
        {!list.length ? <li className="py-2 text-sm text-mute">Nada encontrado.</li> : null}
      </ul>
      {canCreate ? (
        <button onClick={() => setOwn(true)} className="press h-11 text-sm font-bold text-acc-2">
          Não achou? Criar um exercício próprio
        </button>
      ) : null}
    </div>
  );
}

function OwnExercise({ onAdd, onBack }: { onAdd: (e: PlanExercise) => void; onBack: () => void }) {
  const [name, setName] = useState("");
  const [g, setG] = useState<Exercise["g"]>("Peito");
  const [equip, setEquip] = useState<Equip>("halter");
  const [uni, setUni] = useState(false);
  const sel = "h-12 w-full rounded-xl border border-transparent bg-card-2 px-3 text-base";
  return (
    <form
      className="grid gap-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (name.trim().length < 2) return;
        const cardio = equip === "cardio" || g === "Cardio";
        onAdd({
          custom: {
            name: name.trim().slice(0, 60),
            g: cardio ? "Cardio" : g,
            equip: cardio ? "cardio" : equip,
            uni,
          },
          sets: cardio ? 1 : 3,
          reps: cardio ? "15" : "10",
        });
      }}
    >
      <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
        Nome
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          required
          autoFocus
          className={sel}
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
          Grupo
          <select value={g} onChange={(e) => setG(e.target.value as Exercise["g"])} className={sel}>
            {MUSCLE_GROUPS.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
          Equipamento
          <select value={equip} onChange={(e) => setEquip(e.target.value as Equip)} className={sel}>
            {EQUIPS.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="flex items-center gap-3 text-sm text-ink-2">
        <input
          type="checkbox"
          checked={uni}
          onChange={(e) => setUni(e.target.checked)}
          className="size-5 accent-[var(--acc)]"
        />
        Feito um lado de cada vez
      </label>
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="press h-12 rounded-xl border border-transparent bg-card-2 font-bold"
        >
          Voltar
        </button>
        <button type="submit" className="press h-12 rounded-xl bg-acc font-bold text-on-acc">
          Adicionar
        </button>
      </div>
    </form>
  );
}

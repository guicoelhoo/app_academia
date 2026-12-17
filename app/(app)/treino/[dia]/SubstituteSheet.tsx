"use client";
// Folha "Trocar exercício": opções do mesmo músculo, só para o treino de hoje.
import { MuscleThumb } from "@/components/MuscleFigure";
import { Button } from "@/components/ui/primitives";
import type { LibExercise } from "@/domain/builder/library";

export function SubstituteSheet({
  original,
  current,
  options,
  onPick,
}: {
  original: string;
  current: LibExercise | null;
  options: LibExercise[];
  onPick: (key: string | null) => void;
}) {
  return (
    <div className="grid gap-3">
      <p className="text-sm text-mute">
        Vale só para o treino de hoje. As cargas do substituto ficam separadas e não mudam a
        sugestão de {original}.
      </p>
      {current ? (
        <Button block onClick={() => onPick(null)}>
          Voltar para {original}
        </Button>
      ) : null}
      <ul className="grid gap-1.5">
        {options
          .filter((e) => e.key !== current?.key)
          .map((e) => (
            <li key={e.key}>
              <button
                onClick={() => onPick(e.key)}
                className="press grid w-full grid-cols-[40px_1fr] items-center gap-3 rounded-xl border border-line bg-card px-3 py-2.5 text-left"
              >
                <MuscleThumb group={e.g} size="sm" />
                <span>
                  <b className="text-[15px] font-semibold">{e.name}</b>
                  <small className="block text-[13px] text-mute">
                    {e.equip}
                    {e.uni ? " · um lado por vez" : ""}
                  </small>
                </span>
              </button>
            </li>
          ))}
      </ul>
    </div>
  );
}

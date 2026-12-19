"use client";
// Folha "Trocar exercício": opções do mesmo músculo, para o treino de hoje ou até o fim do bloco.
import { useState } from "react";
import { ExerciseThumb } from "@/components/ExerciseArt";
import { Button, Tabs } from "@/components/ui/primitives";
import type { LibExercise } from "@/domain/builder/library";
import type { SwapScope } from "@/domain/substitutes";

export function SubstituteSheet({
  original,
  current,
  options,
  later,
  onPick,
}: {
  original: string;
  current: LibExercise | null;
  options: LibExercise[];
  /** Quantos treinos futuros do bloco têm este exercício; 0 esconde a escolha de alcance. */
  later: number;
  onPick: (key: string | null, scope: SwapScope) => void;
}) {
  const [scope, setScope] = useState<SwapScope>("today");
  return (
    <div className="grid gap-3">
      {later > 0 ? (
        <Tabs
          label="Onde vale a troca"
          value={scope}
          onChange={setScope}
          options={[
            ["today", "Só hoje"],
            ["block", `Até o fim do bloco (+${later})`],
          ]}
        />
      ) : null}
      <p className="text-sm text-mute">
        {scope === "block"
          ? `Vale para hoje e para os próximos ${later} treinos do bloco com este exercício. Treinos já feitos não mudam.`
          : "Vale só para o treino de hoje."}{" "}
        As cargas do substituto ficam separadas e não mudam a sugestão de {original}.
      </p>
      {current ? (
        <Button block onClick={() => onPick(null, scope)}>
          Voltar para {original}
        </Button>
      ) : null}
      <ul className="grid gap-1.5">
        {options
          .filter((e) => e.key !== current?.key)
          .map((e) => (
            <li key={e.key}>
              <button
                onClick={() => onPick(e.key, scope)}
                className="press grid w-full grid-cols-[48px_1fr] items-center gap-3 border-t border-line py-2.5 text-left"
              >
                <ExerciseThumb name={e.name} group={e.g} size="sm" />
                <span>
                  <b className="text-sm font-semibold">{e.name}</b>
                  <small className="block text-xs text-mute">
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

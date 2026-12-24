// O que é o RPE, com a escala e o esforço pedido neste exercício destacado.
import { cx } from "@/components/ui/primitives";
import { effortText } from "@/domain/firstWorkout";
import { nf } from "@/domain/format";
import type { WeekPrescription } from "@/domain/program/schema";
import { isTimed } from "@/domain/reps";
import { effortScale } from "@/domain/workoutFlow";

export function EffortSheet({
  p,
  cardio,
  weighted,
}: {
  p: WeekPrescription;
  cardio: boolean;
  /** Usa peso: dá para acertar o esforço mudando a carga. */
  weighted: boolean;
}) {
  if (cardio || isTimed(p))
    return (
      <div className="grid gap-3">
        <p className="text-lg font-bold">
          {cardio ? "Em ritmo de conversa: dá para falar uma frase inteira." : `${effortText(p)}.`}
        </p>
        <p className="text-mute">
          RPE é a nota de esforço, de 1 a 10: 1 é parado e 10 é o seu máximo. Aqui a ficha pede{" "}
          {nf(p.rpe, 1)}.
        </p>
      </div>
    );
  return (
    <div className="grid gap-3">
      <p className="text-mute">
        RPE é a nota de esforço da série. Pense em quantas repetições ainda sairiam quando você
        parou.
      </p>
      <ol className="grid gap-1" aria-label="Escala de RPE">
        {effortScale(p.rpe).map((r) => (
          <li
            key={r.rpe}
            className={cx(
              "grid min-h-11 grid-cols-[36px_1fr_auto] items-center gap-3 rounded-xl px-3",
              r.on ? "bg-acc-soft font-bold" : "text-ink-2",
            )}
          >
            <span className="display text-[26px]">{r.rpe}</span>
            <span>
              {r.label}
              {r.on ? <span className="sr-only"> (o que a ficha pede)</span> : null}
            </span>
            <span className="flex gap-1" aria-hidden="true">
              {[...Array(5).keys()].map((n) => (
                <i
                  key={n}
                  className={cx("h-4 w-2 rounded-xs", n < r.spare ? "bg-acc" : "bg-card-3")}
                />
              ))}
            </span>
          </li>
        ))}
      </ol>
      {weighted ? (
        <p className="text-mute">
          Sobraram mais do que isso? Suba a carga na próxima série. Sobraram menos? Baixe.
        </p>
      ) : null}
    </div>
  );
}

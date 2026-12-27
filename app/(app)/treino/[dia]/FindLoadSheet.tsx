"use client";
// Folha "Achar minha carga": a pessoa testa um peso, diz quantas repetições ainda sairiam e recebe
// o próximo. Os testes ficam só aqui; nada é gravado até ela usar a carga nas séries.
import { useEffect, useRef, useState } from "react";
import { Button, cx } from "@/components/ui/primitives";
import { nextLoad, spareRange, SPARE, type SpareId } from "@/domain/firstWorkout";
import { nf, parseNumber } from "@/domain/format";
import { firstReps } from "@/domain/program/calendar";
import type { WeekPrescription } from "@/domain/program/schema";

const kgText = (v: number) => `${nf(v, Number.isInteger(v) ? 0 : 1)} kg`;

export function FindLoadSheet({
  p,
  bar,
  dumbbell,
  initial,
  started,
  onUse,
}: {
  p: WeekPrescription;
  /** Peso da barra vazia, ou null se o exercício não usa barra. */
  bar: number | null;
  dumbbell: boolean;
  initial: number | null;
  /** Já tem série marcada: a carga vai só para as que faltam. */
  started: boolean;
  onUse: (kg: number) => void;
}) {
  const [raw, setRaw] = useState(
    initial ? String(initial).replace(".", ",") : bar ? String(bar) : "",
  );
  const [spare, setSpare] = useState<SpareId | null>(null);
  // Peso do teste seguinte, sugerido pelo anterior.
  const [tested, setTested] = useState<number | null>(null);
  const result = useRef<HTMLDivElement>(null);
  // Na pirâmide, testa com as repetições da primeira série.
  const asked = p.r.includes("/") ? firstReps(p) : p.r;
  // Em tela pequena o resultado fica abaixo da dobra.
  useEffect(() => {
    if (spare) result.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [spare]);
  const kg = parseNumber(raw) ?? 0;
  const next =
    kg > 0 && spare ? nextLoad(kg, spare, p, { dumbbell, min: Math.min(bar ?? 0, kg) }) : null;

  return (
    <div className="grid gap-5">
      <p className="text-sm text-ink-2">
        {tested
          ? `Agora faça ${asked} repetições com ${kgText(tested)}.`
          : initial
            ? `Faça ${asked} repetições com esse peso.`
            : `${bar ? "Comece só com a barra" : "Escolha um peso que pareça leve"}, ou com um que você já conhece, e faça ${asked} repetições.`}{" "}
        A carga certa é a que deixa {spareRange(p)} sobrando.
      </p>
      <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
        Peso que você usou{bar ? ", com a barra" : dumbbell ? ", em cada halter" : ""}
        <span className="flex h-[60px] items-center rounded-xl border border-transparent bg-card-2 px-4 focus-within:border-acc">
          <input
            inputMode="decimal"
            value={raw}
            placeholder="0"
            onChange={(e) => {
              setRaw(e.target.value.replace(/[^0-9.,]/g, "").slice(0, 6));
              setSpare(null);
            }}
            className="display w-full bg-transparent text-[36px] outline-none placeholder:text-dim focus-visible:outline-none"
          />
          <span className="font-semibold text-mute">kg</span>
        </span>
      </label>

      <div className="grid gap-2" role="group" aria-label="Quantas repetições ainda sairiam?">
        <h3 className="text-lg">Quantas repetições ainda sairiam?</h3>
        <div className="grid grid-cols-4 gap-2">
          {SPARE.map((o) => (
            <button
              key={o.id}
              type="button"
              disabled={!kg}
              aria-pressed={spare === o.id}
              onClick={() => setSpare(o.id)}
              className={cx(
                "press min-h-12 rounded-xl border px-1 text-sm font-bold disabled:opacity-50",
                o.id.length > 1 || o.id === "0" || o.id === "5" ? "col-span-2" : "",
                spare === o.id ? "border-ink bg-ink text-bg" : "border-line-2 text-ink-2",
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
        {!kg ? <p className="text-sm text-mute">Digite o peso para responder.</p> : null}
      </div>

      <div ref={result} className="grid gap-3" aria-live="polite">
        {next ? (
          <>
            <div className="grid gap-1 border-t border-line pt-4">
              <b className="display text-[36px] leading-none">{kgText(next.kg)}</b>
              <p className="text-sm text-ink-2">
                {next.verdict === "right"
                  ? "É essa a sua carga. O teste já pode valer como uma série."
                  : next.verdict === "min"
                    ? `${bar ? "A barra vazia ainda está pesada. Use uma mais leve (10 ou 15 kg), se houver," : "O menor peso ainda está pesado. Escolha um menor, se houver,"} ou feche e toque em Trocar para fazer outro exercício do mesmo músculo.`
                    : `${next.verdict === "up" ? "Estava leve" : "Estava pesado"}. Descanse 1 minuto e tente com ${kgText(next.kg)}, ou o mais perto disso que houver.`}
              </p>
            </div>
            {next.verdict === "up" || next.verdict === "down" ? (
              <Button
                variant="primary"
                size="lg"
                block
                onClick={() => {
                  setTested(next.kg);
                  setRaw(String(next.kg).replace(".", ","));
                  setSpare(null);
                }}
              >
                Testar com {kgText(next.kg)}
              </Button>
            ) : null}
            {next.verdict !== "min" ? (
              <Button
                variant={next.verdict === "right" ? "primary" : "secondary"}
                size={next.verdict === "right" ? "lg" : "md"}
                block
                onClick={() => onUse(next.kg)}
              >
                {next.verdict === "right" ? "Usar" : "Já usar"} {kgText(next.kg)}{" "}
                {started ? "nas séries que faltam" : "nas séries"}
              </Button>
            ) : null}
          </>
        ) : null}
        <p className="text-xs text-mute">
          Dor em articulação ou pontada não é esforço: pare e troque o exercício.
        </p>
      </div>
    </div>
  );
}

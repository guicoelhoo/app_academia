"use client";
// Ilustração do exercício. Cada arquivo tem dois quadros lado a lado (início | fim): a miniatura
// mostra o primeiro e a versão grande alterna os dois. Sem ilustração (ou sem o arquivo, offline),
// volta a figura do músculo.
import { useState } from "react";
import { illustrationFor } from "@/domain/illustrations";
import type { MuscleGroup } from "@/domain/program/schema";
import { MuscleThumb } from "./MuscleFigure";
import { cx } from "./ui/primitives";

// Traço preto em fundo transparente: inverte no tema escuro.
const LINE = "max-w-none invert light:invert-0";

export function ExerciseThumb({
  name,
  group,
  size = "md",
}: {
  name: string;
  group: MuscleGroup;
  size?: "sm" | "md";
}) {
  const src = illustrationFor(name);
  const [failed, setFailed] = useState<string | null>(null);
  const box = size === "md" ? "size-16" : "size-12";
  if (!src || failed === src)
    return (
      <span className={cx("grid flex-none place-items-center", box)}>
        <MuscleThumb group={group} size={size} />
      </span>
    );
  return (
    <span className={cx("block flex-none overflow-hidden rounded-xl bg-card-2", box)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- arquivo estático já no tamanho certo */}
      <img
        src={src}
        alt=""
        loading="lazy"
        onError={() => setFailed(src)}
        className={cx(LINE, "h-full w-[200%]")}
      />
    </span>
  );
}

/** Ilustração grande, alternando início e fim. Tocar pausa. Com "reduzir movimento", os dois lado a lado. */
export function ExerciseArt({ name }: { name: string }) {
  const src = illustrationFor(name);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!src) return null;
  if (failed)
    return (
      <p className="rounded-xl bg-card-2 px-4 py-8 text-center text-sm text-mute">
        A ilustração aparece quando houver internet.
      </p>
    );
  return (
    <figure className="grid gap-2">
      <button
        onClick={() => setPaused(!paused)}
        aria-label={paused ? "Continuar a animação" : "Pausar a animação"}
        className="mx-auto block aspect-square w-full max-w-[340px] overflow-hidden rounded-xl bg-card-2 motion-reduce:aspect-[2/1] motion-reduce:max-w-none"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- arquivo estático já no tamanho certo */}
        <img
          src={src}
          alt={`Início e fim do movimento: ${name}`}
          onError={() => setFailed(true)}
          style={{ animationPlayState: paused ? "paused" : "running" }}
          className={cx(LINE, "art-flip h-full w-[200%] motion-reduce:w-full")}
        />
      </button>
      {/* A licença pede autor, licença e aviso de que houve mudança. */}
      <figcaption className="text-center text-xs text-mute">
        Ilustração adaptada de{" "}
        <a
          href="https://github.com/everkinetic/data"
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
        >
          Everkinetic
        </a>
        ,{" "}
        <a
          href="https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br"
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
        >
          CC BY-SA 4.0
        </a>
      </figcaption>
    </figure>
  );
}

"use client";
// Imagem do exercício. O desenho tem dois quadros lado a lado (início | fim): a miniatura mostra o
// primeiro e a versão grande alterna os dois. Sem desenho, a miniatura usa a capa do vídeo; sem
// nenhum dos dois (ou sem o arquivo, offline), volta a figura do músculo.
import { useRef, useState } from "react";
import { mediaFor } from "@/domain/illustrations";
import type { MuscleGroup } from "@/domain/program/schema";
import { MuscleThumb } from "./MuscleFigure";
import { cx, Tabs } from "./ui/primitives";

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
  const media = mediaFor(name);
  const src = media?.drawing ?? media?.video?.poster;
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
        className={media?.drawing ? cx(LINE, "h-full w-[200%]") : "size-full object-cover"}
      />
    </span>
  );
}

/** Movimento em tamanho grande: vídeo quando houver, com o desenho como opção e reserva offline. */
export function ExerciseArt({ name }: { name: string }) {
  const media = mediaFor(name);
  const [view, setView] = useState<"video" | "drawing">(media?.video ? "video" : "drawing");
  const [videoFailed, setVideoFailed] = useState(false);
  if (!media) return null;
  const { video, drawing } = media;
  const showVideo = video && (view === "video" || !drawing);
  return (
    <div className="grid gap-3">
      {video && drawing ? (
        <Tabs
          label="Como ver o movimento"
          value={view}
          onChange={setView}
          options={[
            ["video", "Vídeo"],
            ["drawing", "Desenho"],
          ]}
        />
      ) : null}
      {showVideo && !videoFailed ? (
        <Video name={name} {...video} onFail={() => setVideoFailed(true)} />
      ) : (
        <>
          {showVideo ? (
            <p className="text-center text-sm text-mute">O vídeo aparece quando houver internet.</p>
          ) : null}
          {drawing ? <Drawing name={name} src={drawing} /> : null}
        </>
      )}
    </div>
  );
}

function Video({
  name,
  src,
  poster,
  onFail,
}: {
  name: string;
  src: string;
  poster: string;
  onFail: () => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  // A folha só abre com um toque, então isto roda sempre no aparelho.
  const [auto] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };
  return (
    <figure className="grid gap-2">
      <button
        onClick={toggle}
        aria-label={playing ? "Pausar o vídeo" : "Tocar o vídeo"}
        className="relative block aspect-video w-full overflow-hidden rounded-xl bg-card-2"
      >
        <video
          ref={ref}
          src={src}
          poster={poster}
          autoPlay={auto}
          loop
          muted
          playsInline
          preload="auto"
          aria-label={`Vídeo do movimento: ${name}`}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={onFail}
          className="size-full object-cover"
        />
        {playing ? null : (
          <span className="absolute right-3 bottom-3 rounded-xl bg-black/70 px-3 py-1.5 text-sm font-semibold text-white">
            Tocar
          </span>
        )}
      </button>
      <Credit what="Vídeo adaptado de Goulart, em" href="https://wger.de" source="wger.de" />
    </figure>
  );
}

/** Desenho alternando início e fim. Tocar pausa. Com "reduzir movimento", os dois lado a lado. */
function Drawing({ name, src }: { name: string; src: string }) {
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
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
      <Credit
        what="Desenho adaptado de"
        href="https://github.com/everkinetic/data"
        source="Everkinetic"
      />
    </figure>
  );
}

/** A licença pede autor, licença e aviso de que houve mudança. */
function Credit({ what, href, source }: { what: string; href: string; source: string }) {
  const link = "underline underline-offset-2";
  return (
    <figcaption className="text-center text-xs text-mute">
      {what}{" "}
      <a href={href} target="_blank" rel="noreferrer" className={link}>
        {source}
      </a>
      ,{" "}
      <a
        href="https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br"
        target="_blank"
        rel="noreferrer"
        className={link}
      >
        CC BY-SA 4.0
      </a>
    </figcaption>
  );
}

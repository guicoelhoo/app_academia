"use client";
// Imagem do exercício: modelo 3D, vídeo ou desenho, nesta ordem. O desenho tem dois quadros lado a
// lado (início | fim): a miniatura mostra o primeiro e a versão grande alterna os dois. Sem imagem
// (ou sem o arquivo, offline), a miniatura volta para a figura do músculo.
import { useRef, useState } from "react";
import { mediaFor } from "@/domain/illustrations";
import { modelPoster } from "@/domain/models3d";
import type { MuscleGroup } from "@/domain/program/schema";
import { useFigure } from "@/lib/session/AccountContext";
import { Exercise3D } from "./Exercise3D";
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
  /** fill: quadrado da largura da coluna. */
  size?: "sm" | "md" | "fill";
}) {
  const media = mediaFor(name);
  const body = useFigure();
  const src = media?.model
    ? modelPoster(media.model, body)
    : (media?.drawing ?? media?.video?.poster);
  const [failed, setFailed] = useState<string | null>(null);
  const box = { sm: "size-12", md: "size-16", fill: "aspect-square w-full" }[size];
  if (!src || failed === src)
    return (
      <span className={cx("grid flex-none place-items-center", box)}>
        <MuscleThumb group={group} size={size === "sm" ? "sm" : "md"} />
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
        className={src === media?.drawing ? cx(LINE, "h-full w-[200%]") : "size-full object-cover"}
      />
    </span>
  );
}

type View = "model" | "video" | "drawing";
const VIEW_LABEL: Record<View, string> = { model: "3D", video: "Vídeo", drawing: "Desenho" };

/** Movimento em tamanho grande. O que não abrir (sem internet, por exemplo) dá lugar ao desenho. */
export function ExerciseArt({ name }: { name: string }) {
  const media = mediaFor(name);
  const body = useFigure();
  const views = (["model", "video", "drawing"] as const).filter((v) => media?.[v]);
  const [chosen, setView] = useState<View | undefined>(views[0]);
  const [failed, setFailed] = useState<View[]>([]);
  if (!media || !chosen) return null;
  const { model, video, drawing } = media;
  const fail = (v: View) => setFailed((f) => [...f, v]);
  const broken = failed.includes(chosen);
  return (
    <div className="grid gap-3">
      {views.length > 1 ? (
        <Tabs
          label="Como ver o movimento"
          value={chosen}
          onChange={(v) => {
            setView(v);
            setFailed([]); // voltar à aba tenta de novo
          }}
          options={views.map((v) => [v, VIEW_LABEL[v]] as const)}
        />
      ) : null}
      {broken ? (
        <p className="text-center text-sm text-mute">
          {chosen === "model"
            ? "O modelo 3D não abriu. Confira a internet e tente de novo."
            : "O vídeo aparece quando houver internet."}
        </p>
      ) : null}
      {chosen === "model" && model && !broken ? (
        <Exercise3D key={model} id={model} body={body} name={name} onFail={() => fail("model")} />
      ) : chosen === "video" && video && !broken ? (
        <Video name={name} {...video} onFail={() => fail("video")} />
      ) : drawing ? (
        <Drawing name={name} src={drawing} />
      ) : model ? (
        // eslint-disable-next-line @next/next/no-img-element -- arquivo estático já no tamanho certo
        <img
          src={modelPoster(model, body)}
          alt={`Movimento: ${name}`}
          className="mx-auto aspect-square w-full max-w-80 rounded-xl bg-card-2 object-contain"
        />
      ) : null}
    </div>
  );
}

/** Modelo 3D pelo id do acervo; sem internet, fica a capa. */
export function MoveArt({ model, name }: { model: string; name: string }) {
  const body = useFigure();
  const [failed, setFailed] = useState(false);
  if (!failed)
    return <Exercise3D id={model} body={body} name={name} onFail={() => setFailed(true)} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- arquivo estático já no tamanho certo
    <img
      src={modelPoster(model, body)}
      alt={`Movimento: ${name}`}
      className="mx-auto aspect-square w-full max-w-80 rounded-xl bg-card-2 object-contain"
    />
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

"use client";
// Modelo 3D do exercício: arrastar gira, tocar no botão pausa. O three.js (cerca de 150 KB) só é
// baixado quando alguém abre um movimento. Até carregar, aparece a capa.
import { useEffect, useRef, useState } from "react";
import { type Body, modelPoster } from "@/domain/models3d";
import type { ExercisePlayer } from "@/player3d/player";
import { Icon } from "./ui/Icon";
import { cx } from "./ui/primitives";

export function Exercise3D({
  id,
  body,
  name,
  onFail,
}: {
  id: string;
  body: Body;
  name: string;
  onFail: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const player = useRef<ExercisePlayer | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [slow, setSlow] = useState(false);
  const fail = useRef(onFail);
  useEffect(() => {
    fail.current = onFail;
  });

  // Um canvas novo a cada abertura: o anterior perde a placa de vídeo ao fechar.
  useEffect(() => {
    let alive = true;
    const canvas = document.createElement("canvas");
    canvas.className = "block size-full cursor-grab active:cursor-grabbing";
    box.current?.append(canvas);
    const lost = () => {
      if (alive) fail.current();
    };
    canvas.addEventListener("webglcontextlost", lost);
    (async () => {
      const { ExercisePlayer } = await import("@/player3d/player");
      if (!alive) return;
      const accent = getComputedStyle(canvas).getPropertyValue("--acc").trim() || "#ff5722";
      const p = new ExercisePlayer(canvas, accent);
      player.current = p;
      if (!(await p.load(id, body)) || !alive) return;
      setReady(true);
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      p.play();
      setPlaying(true);
    })().catch(() => {
      if (alive) fail.current();
    });
    return () => {
      alive = false;
      player.current?.dispose();
      player.current = null;
      canvas.remove();
      setReady(false);
      setPlaying(false);
    };
  }, [id, body]);

  const toggle = () => {
    const p = player.current;
    if (!p) return;
    if (p.playing) p.pause();
    else p.play();
    setPlaying(p.playing);
  };
  const toggleSlow = () => {
    if (player.current) player.current.speed = slow ? 1 : 0.5;
    setSlow(!slow);
  };
  const chip =
    "press flex h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold whitespace-nowrap";
  return (
    <figure className="grid gap-2">
      <div className="relative aspect-square max-h-[56dvh] w-full overflow-hidden rounded-xl bg-card-2">
        <div
          ref={box}
          role="img"
          aria-label={`Movimento em 3D: ${name}`}
          className={cx("size-full", !ready && "opacity-0")}
        />
        {ready ? null : (
          // eslint-disable-next-line @next/next/no-img-element -- arquivo estático já no tamanho certo
          <img
            src={modelPoster(id, body)}
            alt=""
            className="absolute inset-0 size-full animate-pulse object-contain motion-reduce:animate-none"
          />
        )}
      </div>
      <div className="flex items-center justify-between gap-2">
        <button onClick={toggle} disabled={!ready} className={cx(chip, "bg-card-2")}>
          <Icon name={playing ? "pause" : "play"} size={18} /> {playing ? "Pausar" : "Tocar"}
        </button>
        <span className="text-xs text-mute" aria-live="polite">
          {ready ? "Arraste para girar" : "Carregando…"}
        </span>
        <button
          onClick={toggleSlow}
          disabled={!ready}
          aria-pressed={slow}
          className={cx(chip, slow ? "bg-acc-soft text-acc-ink" : "bg-card-2")}
        >
          Devagar
        </button>
      </div>
      <figcaption className="text-center text-xs text-mute">
        Modelo adaptado de{" "}
        <a
          href="https://github.com/cihataykas/talktofit-3d-exercises"
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
        >
          TalktoFit 3D Exercises
        </a>
        , licença{" "}
        <a
          href="/exercicios/3d/LICENSE.txt"
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
        >
          MIT
        </a>
      </figcaption>
    </figure>
  );
}

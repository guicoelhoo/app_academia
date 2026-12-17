"use client";
// Prévia da imagem de compartilhar e o botão. A imagem é desenhada ao abrir, para o toque em
// Compartilhar não esperar nada. Passe `data` memorizado: cada objeto novo desenha de novo.
import { useEffect, useState } from "react";
import { drawCard, type CardData } from "@/lib/shareCard";
import { shareFile } from "@/lib/shareFile";
import { toast } from "./Toast";
import { Icon } from "./ui/Icon";
import { Button } from "./ui/primitives";

export function ShareImage({ data, file, alt }: { data: CardData; file: string; alt: string }) {
  const [img, setImg] = useState<{ blob: Blob; url: string } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    let url = "";
    drawCard(data).then(
      (blob) => {
        if (!alive) return;
        url = URL.createObjectURL(blob);
        setImg({ blob, url });
      },
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [data]);

  if (failed) return null; // os números continuam na tela em texto
  return (
    <div className="grid gap-3">
      {img ? (
        // eslint-disable-next-line @next/next/no-img-element -- imagem criada no aparelho (blob)
        <img
          src={img.url}
          alt={alt}
          width={1080}
          height={1350}
          className="mx-auto h-auto max-h-[46dvh] w-auto rounded-card border border-line-2"
        />
      ) : (
        <div
          className="mx-auto aspect-[4/5] h-[46dvh] max-w-full rounded-card bg-card-2"
          aria-busy="true"
          aria-label="Preparando a imagem"
        />
      )}
      <Button
        variant="primary"
        block
        disabled={!img}
        onClick={async () => {
          if (img && (await shareFile(img.blob, file)) === "saved") toast("Imagem salva.");
        }}
      >
        <Icon name="share" size={20} /> Compartilhar
      </Button>
    </div>
  );
}

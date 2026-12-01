"use client";
// Foto de perfil no bucket privado "avatars" (<uid>/avatar-<carimbo>.jpg). O nome muda a cada
// troca, então o link assinado nunca mostra a foto antiga do cache.
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

const SIZE = 384;
// Links assinados valem 1 h; reaproveitados por até 50 min.
const cache = new Map<string, { url: string; at: number }>();
const fresh = (path: string) => {
  const c = cache.get(path);
  return c && Date.now() - c.at < 50 * 60_000 ? c.url : null;
};

/** Recorta o centro em quadrado e reduz para JPEG (bem abaixo do limite de 512 KB do bucket). */
async function toSquareJpeg(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const m = Math.min(bmp.width, bmp.height);
  const c = document.createElement("canvas");
  c.width = c.height = SIZE;
  c.getContext("2d")!.drawImage(
    bmp,
    (bmp.width - m) / 2,
    (bmp.height - m) / 2,
    m,
    m,
    0,
    0,
    SIZE,
    SIZE,
  );
  bmp.close();
  return new Promise((ok, fail) =>
    c.toBlob((b) => (b ? ok(b) : fail(new Error("imagem"))), "image/jpeg", 0.85),
  );
}

/** Envia a nova foto, grava o caminho no perfil e apaga a anterior. Devolve o novo caminho. */
export async function uploadAvatar(userId: string, file: File, previous: string | null) {
  const db = supabaseBrowser();
  const blob = await toSquareJpeg(file);
  const path = `${userId}/avatar-${Date.now()}.jpg`;
  const up = await db.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg" });
  if (up.error) throw up.error;
  const { error } = await db.from("profiles").update({ avatar_path: path }).eq("id", userId);
  if (error) {
    await db.storage.from("avatars").remove([path]);
    throw error;
  }
  if (previous) await db.storage.from("avatars").remove([previous]);
  return path;
}

/** Link temporário (1 h) para exibir a foto; null enquanto carrega ou sem foto. */
export function useAvatarUrl(path: string | null) {
  const [, rerender] = useState(0);
  useEffect(() => {
    if (!path || fresh(path)) return;
    let alive = true;
    supabaseBrowser()
      .storage.from("avatars")
      .createSignedUrl(path, 3600)
      .then(({ data }: { data: { signedUrl: string } | null }) => {
        if (!data || !alive) return;
        cache.set(path, { url: data.signedUrl, at: Date.now() });
        rerender((n) => n + 1);
      });
    return () => {
      alive = false;
    };
  }, [path]);
  return path ? fresh(path) : null;
}

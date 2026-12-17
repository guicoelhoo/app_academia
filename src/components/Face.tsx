"use client";
// Rosto da pessoa: foto de perfil ou as iniciais.
import { useAvatarUrl } from "@/lib/session/avatar";
import { cx } from "./ui/primitives";

export const initialsOf = (name: string | null | undefined) =>
  (name ?? "")
    .split(" ")
    .filter(Boolean)
    .map((x) => x[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

export function Face({
  name,
  path,
  className = "size-10 text-sm",
}: {
  name: string | null;
  path?: string | null;
  /** Tamanho do círculo e da letra. */
  className?: string;
}) {
  const url = useAvatarUrl(path ?? null);
  return (
    <span
      aria-hidden="true"
      className={cx(
        "grid flex-none place-items-center overflow-hidden rounded-full bg-card-3 font-bold",
        className,
      )}
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- link assinado e temporário
        <img src={url} alt="" className="size-full object-cover" />
      ) : (
        initialsOf(name) || "@"
      )}
    </span>
  );
}

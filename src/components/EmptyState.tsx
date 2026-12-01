import Image from "next/image";
import type { ReactNode } from "react";

/** Estado vazio de tela inteira (ex.: usuário sem programa). */
export function EmptyState({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <section className="grid min-h-[70dvh] content-center justify-items-start gap-5">
      <Image src="/brand/brasa-symbol.svg" alt="" width={56} height={56} />
      <div className="grid gap-2">
        <h1 className="text-[34px] leading-[1.05] font-extrabold tracking-tight">{title}</h1>
        <p className="max-w-[34ch] text-mute">{body}</p>
      </div>
      {children}
    </section>
  );
}

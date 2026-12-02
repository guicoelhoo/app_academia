// Páginas públicas de texto (termos e privacidade): sem login, sem barra do app.
import Link from "next/link";
import type { ReactNode } from "react";

export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto grid w-full max-w-[640px] gap-6 px-5 pt-[calc(var(--safe-t)+28px)] pb-[calc(var(--safe-b)+48px)] text-[15px] leading-relaxed text-ink-2 [&_h1]:text-[30px] [&_h1]:text-ink [&_h2]:mt-2 [&_h2]:text-lg [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_ul]:grid [&_ul]:gap-1.5">
      <Link href="/cadastro" className="text-sm font-semibold text-acc-2">
        ← Voltar
      </Link>
      {children}
    </main>
  );
}

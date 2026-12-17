import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Página não encontrada" };

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-[70dvh] w-full max-w-[520px] content-center gap-6 px-5 py-10">
      <div className="grid gap-2">
        <h1 className="text-2xl">Página não encontrada</h1>
        <p className="text-mute">O endereço pode ter mudado ou estar incompleto.</p>
      </div>
      <Link
        href="/"
        className="press grid h-14 place-items-center rounded-2xl bg-acc px-4 font-bold text-on-acc"
      >
        Ir para o Início
      </Link>
    </main>
  );
}

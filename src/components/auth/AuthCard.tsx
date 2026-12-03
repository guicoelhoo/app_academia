import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

/** Moldura das telas de entrada: logo, título e o formulário. */
export function AuthCard({
  title,
  lead,
  children,
}: {
  title: string;
  lead?: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-[420px] content-center gap-8 px-5 pt-[calc(var(--safe-t)+32px)] pb-[calc(var(--safe-b)+32px)]">
      {/* O logo leva à página de entrada (o que é o app). */}
      <Link href="/conheca" className="justify-self-start" aria-label="Brasa: conheça o app">
        <Image
          src="/brand/brasa-horizontal.svg"
          alt=""
          width={150}
          height={38}
          priority
          className="light:hidden"
        />
        <Image
          src="/brand/brasa-horizontal-light.svg"
          alt=""
          width={150}
          height={38}
          className="hidden light:block"
        />
      </Link>
      <div className="grid gap-2">
        <h1 className="text-[40px] leading-[0.95]">{title}</h1>
        {lead ? <p className="text-mute">{lead}</p> : null}
      </div>
      {children}
    </main>
  );
}

export function Field({
  label,
  ...input
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
      {label}
      <input
        {...input}
        className="h-[52px] w-full rounded-[14px] border border-line-2 bg-card px-4 text-base text-ink outline-none focus:border-acc"
      />
    </label>
  );
}

export function FormMessage({ error, ok }: { error?: string; ok?: string }) {
  if (error)
    return (
      <p role="alert" className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">
        {error}
      </p>
    );
  if (ok)
    return (
      <p role="status" className="rounded-2xl bg-acc-soft px-4 py-3 text-sm text-acc-ink">
        {ok}
      </p>
    );
  return null;
}

export function SubmitButton({ children, pending }: { children: ReactNode; pending: boolean }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="h-14 rounded-2xl bg-acc text-[17px] font-bold text-white transition active:scale-[.98] disabled:opacity-60"
    >
      {pending ? "Aguarde…" : children}
    </button>
  );
}

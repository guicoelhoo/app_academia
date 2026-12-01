"use client";
// Início provisório da fase 3: confirma login e programa. A tela de verdade vem na fase 5.
import { SignOutButton, useReadyAccount } from "./AppShell";

export default function Home() {
  const account = useReadyAccount();
  if (!account)
    return (
      <section className="grid min-h-[70dvh] content-center gap-4" aria-busy="true">
        <div className="h-5 w-16 rounded-full bg-card" />
        <div className="h-11 w-48 rounded-2xl bg-card" />
        <div className="h-5 w-64 rounded-full bg-card" />
      </section>
    );

  const { profile, program } = account;
  return (
    <section className="grid min-h-[70dvh] content-center gap-4">
      <p className="text-mute">Olá,</p>
      <h1 className="text-[44px] leading-none font-black tracking-tight">
        {profile.name.split(" ")[0]}
      </h1>
      <p className="text-ink-2">
        {program.data.name} · começa em {program.data.startDate.split("-").reverse().join("/")}
      </p>
      <p className="text-mute">As telas do app chegam nas próximas fases.</p>
      <SignOutButton />
    </section>
  );
}

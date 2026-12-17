"use client";
// Aba Amigos. O conteúdo vem da internet; o esqueleto é o das outras abas.
import { AppHeader } from "@/components/AppHeader";
import { useTraining } from "@/store/useTraining";
import { Amigos } from "./Amigos";

export default function AmigosPage() {
  const t = useTraining();
  return (
    <div className="grid gap-8">
      <AppHeader title="Amigos" />
      {t ? (
        <Amigos t={t} />
      ) : (
        <div className="h-72 rounded-xl bg-card" aria-busy="true" aria-label="Carregando" />
      )}
    </div>
  );
}

"use client";
// Como pôr o Brasa na tela inicial quando o navegador não instala sozinho.
import { useState } from "react";
import { toast } from "@/components/Toast";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/ui/primitives";
import { askInstall, useInstallWay, type InstallWay } from "@/lib/install";

const STEPS: Record<"ios" | "android", string[]> = {
  ios: [
    "No Safari, toque em Compartilhar (o quadrado com a seta para cima). Se ele não aparecer, toque antes nos três pontos.",
    "Escolha Adicionar à Tela de Início. Se aparecer a opção de abrir como app, deixe ligada.",
    "Abra o Brasa pelo ícone novo. Se ele pedir, entre com a sua conta: está tudo lá.",
  ],
  android: [
    "Toque nos três pontos do navegador.",
    "Escolha Instalar app ou Adicionar à tela inicial.",
    "Abra o Brasa pelo ícone novo.",
  ],
};

export function InstallGuide({ way }: { way: InstallWay }) {
  return (
    <div className="grid gap-4">
      <p className="text-sm text-ink-2">
        O Brasa abre em tela cheia, direto do ícone
        {way === "ios" ? ", e o lembrete de treino passa a funcionar no iPhone" : ""}.
      </p>
      <ol className="grid gap-3">
        {STEPS[way === "ios" ? "ios" : "android"].map((text, n) => (
          <li key={text} className="grid grid-cols-[28px_1fr] gap-3">
            <span className="display text-[28px] leading-none text-acc" aria-hidden="true">
              {n + 1}
            </span>
            <span className="text-ink-2">{text}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * Instalar com o que o aparelho permitir: a pergunta do navegador ou a folha com o passo a passo.
 * Devolve a folha para quem chama desenhar.
 */
export function useInstall(onAccepted?: () => void) {
  const way = useInstallWay();
  const [open, setOpen] = useState(false);
  async function start() {
    if (way !== "ask") return setOpen(true);
    if (await askInstall().catch(() => false)) {
      toast("Pronto. Abra o Brasa pelo ícone na tela inicial");
      onAccepted?.();
    }
  }
  const sheet = (
    <BottomSheet open={open} onClose={() => setOpen(false)} title="Brasa na tela inicial">
      {open ? <InstallGuide way={way} /> : null}
    </BottomSheet>
  );
  return { way, start, sheet };
}

/** Perfil → Configurações. Some no computador e no app já instalado. */
export function InstallSettings() {
  const { way, start, sheet } = useInstall();
  if (way === "done" || way === "none") return null;
  return (
    <div className="grid gap-2 border-b border-line py-3">
      <b className="font-bold">Brasa na tela inicial</b>
      <small className="text-xs text-mute">Abre em tela cheia, como os outros apps.</small>
      <Button size="sm" className="justify-self-start" onClick={start}>
        {way === "ask" ? "Instalar" : "Ver como instalar"}
      </Button>
      {sheet}
    </div>
  );
}

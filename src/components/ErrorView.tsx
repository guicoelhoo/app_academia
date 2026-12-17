"use client";
// Tela de quando algo quebra. Os registros não se perdem: ficam no aparelho (src/store/logs.ts).
import { useEffect } from "react";
import { Button } from "@/components/ui/primitives";
import { reportError } from "@/lib/reportError";

export function ErrorView({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => reportError("tela", error), [error]);
  return (
    <main className="mx-auto grid min-h-[70dvh] w-full max-w-[520px] content-center gap-6 px-5 py-10">
      <div className="grid gap-2">
        <h1 className="text-2xl">Esta tela não abriu</h1>
        <p className="text-mute">
          O erro foi registrado para ser corrigido. O que você já anotou continua salvo no aparelho.
        </p>
      </div>
      <div className="grid gap-2">
        <Button variant="primary" size="lg" block onClick={retry}>
          Tentar de novo
        </Button>
        {/* Carrega a página do zero: navegar por dentro manteria o estado que quebrou. */}
        {/* eslint-disable-next-line @next/next/no-location-assign-relative-destination */}
        <Button size="lg" block onClick={() => window.location.assign("/")}>
          Voltar ao Início
        </Button>
      </div>
    </main>
  );
}

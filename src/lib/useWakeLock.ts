"use client";
// Mantém a tela acesa enquanto o treino está aberto (iOS 18.4+ no app instalado). O sistema solta a
// trava ao sair do app; ao voltar, ela é pedida de novo.
import { useEffect } from "react";

export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let alive = true;
    const ask = async () => {
      if (document.visibilityState !== "visible" || (lock && !lock.released)) return;
      try {
        const l = await navigator.wakeLock.request("screen");
        if (alive) lock = l;
        else void l.release();
      } catch {
        // bateria fraca ou aparelho sem suporte: a tela apaga como sempre
      }
    };
    void ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", ask);
      void lock?.release().catch(() => {});
    };
  }, [on]);
}

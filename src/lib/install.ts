// Instalar o Brasa na tela inicial. No Android o navegador oferece a instalação uma vez, por um
// evento que pode chegar antes do React (até no primeiro acesso): um script no <head> o guarda.
// No iPhone não existe esse evento; só dá para explicar o caminho.
import { useSyncExternalStore } from "react";

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
declare global {
  interface Window {
    __brasaInstall?: InstallEvent | null;
  }
}

export const isIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export const isInstalled = () =>
  matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** ask: o navegador instala com um toque. ios/android: só dá para explicar. none: computador. */
export type InstallWay = "done" | "ask" | "ios" | "android" | "none";

function installWay(): InstallWay {
  if (isInstalled()) return "done";
  if (isIOS()) return "ios";
  if (!/Android/i.test(navigator.userAgent)) return "none";
  return window.__brasaInstall ? "ask" : "android";
}

function subscribe(cb: () => void) {
  window.addEventListener("brasa:install", cb);
  return () => window.removeEventListener("brasa:install", cb);
}
export const useInstallWay = () =>
  useSyncExternalStore<InstallWay>(subscribe, installWay, () => "none");

/** Abre a pergunta do navegador (precisa vir de um toque). O evento só serve uma vez. */
export async function askInstall(): Promise<boolean> {
  const e = window.__brasaInstall;
  if (!e) return false;
  window.__brasaInstall = null;
  try {
    await e.prompt();
    return (await e.userChoice).outcome === "accepted";
  } finally {
    window.dispatchEvent(new Event("brasa:install"));
  }
}

"use client";
// Registra o service worker (só em produção: no dev ele atrapalharia o recarregamento) e, com
// internet, pede para atualizar a cópia das páginas no máximo uma vez por dia.
const KEY = "brasa:precache-at";
const DAY = 24 * 60 * 60 * 1000;

export async function registerServiceWorker() {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  try {
    const first = !navigator.serviceWorker.controller; // na instalação ele já baixa tudo
    const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    const last = Number(localStorage.getItem(KEY) || 0);
    if (navigator.onLine && Date.now() - last > DAY) {
      if (!first)
        (reg.active ?? (await navigator.serviceWorker.ready).active)?.postMessage("precache");
      localStorage.setItem(KEY, String(Date.now()));
    }
  } catch {
    // Sem service worker o app funciona igual, só não abre sem internet.
  }
}

/** Guarda no aparelho as ilustrações da ficha atual (o service worker pula as que já tem). */
export async function cacheIllustrations(art: string[]) {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  if (!navigator.onLine || !art.length) return;
  const reg = await navigator.serviceWorker.ready;
  reg.active?.postMessage({ art });
}

// Service worker do Brasa: guarda as páginas e os arquivos do app para ele abrir sem internet.
// Escrito à mão (o Serwist para Turbopack ainda não suporta cacheComponents).
//   páginas (HTML)      rede primeiro; sem rede, a última cópia boa daquela página
//   /_next/static       cache primeiro (os nomes têm hash, nunca mudam)
//   ícones, manifest e modelos 3D   cópia na hora e atualiza por trás
// Dados (Supabase) não passam por aqui: ficam no IndexedDB, cuidados pelo próprio app.
const CACHE = "brasa-v1";
const PAGES = [
  "/",
  "/treinos",
  "/progresso",
  "/amigos",
  "/nutricao",
  "/perfil",
  "/corpo",
  ...Array.from({ length: 28 }, (_, i) => `/treino/${i}`),
];
// Lembrete de treino (src/lib/reminders.ts): o servidor manda { title, body, url }.
self.addEventListener("push", (event) => {
  let d = {};
  try {
    d = event.data ? event.data.json() : {};
  } catch {}
  event.waitUntil(
    self.registration.showNotification(d.title || "Brasa", {
      body: d.body || "",
      icon: "/brand/icon-192.png",
      tag: "lembrete", // um aviso novo troca o anterior em vez de empilhar
      data: { url: d.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const c of open)
        if (c.url.startsWith(self.location.origin) && "focus" in c) return c.focus();
      return self.clients.openWindow(url);
    })(),
  );
});

const SKIP = ["/auth/", "/convite/", "/api/", "/dev/", "/sw.js"];
const NAV_TIMEOUT_MS = 4000;

self.addEventListener("install", (event) => {
  event.waitUntil(precache().catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
});

// O app pede para atualizar a cópia das páginas (ao abrir com internet, no máximo 1 vez por dia).
self.addEventListener("message", (event) => {
  if (event.data === "precache") event.waitUntil(precache().catch(() => {}));
  // Ilustrações dos exercícios da ficha, para aparecerem na academia sem sinal.
  if (Array.isArray(event.data?.art)) event.waitUntil(cacheArt(event.data.art).catch(() => {}));
});

async function cacheArt(paths) {
  const cache = await caches.open(CACHE);
  for (const path of paths) {
    if (
      !/^\/exercicios\/((video\/)?\d+|3d\/capas\/[a-z0-9-]+)\.webp$/.test(path) ||
      (await cache.match(path))
    )
      continue;
    const res = await fetch(path);
    if (cacheable(res)) await cache.put(path, res);
  }
}

/** Baixa as páginas do app e todos os arquivos que elas usam. */
async function precache() {
  const cache = await caches.open(CACHE);
  const assets = new Set(["/manifest.webmanifest", "/brand/icon-192.png", "/icon.svg"]);
  await Promise.all(
    PAGES.map(async (path) => {
      const res = await fetch(path, { credentials: "same-origin", cache: "no-store" });
      if (!cacheable(res)) return;
      const html = await res.clone().text();
      for (const m of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)) assets.add(m[1]);
      // As listas de chunks do RSC vêm dentro de scripts: pega também esses caminhos.
      for (const m of html.matchAll(/(\/_next\/static\/[^"\\\s]+?\.(?:js|css|woff2))/g))
        assets.add(m[1]);
      await cache.put(path, res);
    }),
  );
  await Promise.all(
    [...assets].map(async (url) => {
      if (await cache.match(url)) return;
      const res = await fetch(url).catch(() => null);
      if (res && res.ok) await cache.put(url, res);
    }),
  );
}

/** Só guarda respostas boas: nunca um redirecionamento (ex.: para o login). */
const cacheable = (res) => res && res.ok && !res.redirected && res.type === "basic";

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (SKIP.some((p) => url.pathname.startsWith(p))) return;

  if (url.pathname.startsWith("/_next/static/")) return event.respondWith(cacheFirst(req));
  const isRsc = req.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
  if (req.mode === "navigate") return event.respondWith(page(req, url));
  if (isRsc) return event.respondWith(rsc(req, url));
  if (
    /\.(png|svg|webp|ico|webmanifest|woff2?)$/.test(url.pathname) ||
    url.pathname === "/manifest.webmanifest" ||
    // Modelo 3D já aberto uma vez continua abrindo na academia sem sinal.
    /^\/exercicios\/3d\/.+\.gz$/.test(url.pathname)
  )
    return event.respondWith(staleWhileRevalidate(req));
});

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  const net = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    })
    .catch(() => hit);
  return hit || net;
}

/**
 * Cópia sem o endereço de quando foi guardada: assim vale o endereço pedido, com os parâmetros
 * (/treino/3?em=2026-12-23). Com o original, o app abria a página sem eles.
 */
const asAsked = (hit) =>
  new Response(hit.body, { status: hit.status, statusText: hit.statusText, headers: hit.headers });

/** Página: rede primeiro (com limite de tempo); sem rede, a cópia daquela página. */
async function page(req, url) {
  const cache = await caches.open(CACHE);
  try {
    const res = await withTimeout(fetch(req), NAV_TIMEOUT_MS);
    if (cacheable(res)) cache.put(url.pathname, res.clone());
    return res;
  } catch {
    const hit = await cache.match(url.pathname);
    if (hit) return asAsked(hit);
    const home = await cache.match("/");
    return home || Response.error();
  }
}

/**
 * Navegação dentro do app (RSC). Sem rede, devolve o HTML guardado da página: como não é uma
 * resposta RSC, o Next faz a navegação completa, que cai em page() e abre a cópia.
 */
async function rsc(req, url) {
  try {
    return await fetch(req);
  } catch {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(url.pathname);
    if (hit) return asAsked(hit);
    return Response.error();
  }
}

function withTimeout(promise, ms) {
  return new Promise((ok, fail) => {
    const t = setTimeout(() => fail(new Error("timeout")), ms);
    promise.then(
      (v) => (clearTimeout(t), ok(v)),
      (e) => (clearTimeout(t), fail(e)),
    );
  });
}

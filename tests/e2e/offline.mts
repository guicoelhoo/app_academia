// Teste do modo offline num Chromium de verdade, contra o build de produção local.
// Pré-requisitos: Supabase local (Docker) e `bash scripts/prod-local.sh 3100` rodando.
// Uso: npm run test:offline
// Usa o usuário de teste do banco local (docs/OPERACAO.md); nunca rode contra produção.
import { existsSync } from "node:fs";
import { chromium, type Page } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const LOGIN = process.env.TEST_LOGIN ?? "atleta_teste";
const PASSWORD = process.env.TEST_PASSWORD ?? "teste-local-123";
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE))
  throw new Error("Só roda em localhost.");

// Usa o Chromium do Playwright que estiver instalado (a versão exata do pacote pode faltar).
const fallback = `${process.env.LOCALAPPDATA}/ms-playwright/chromium-1248/chrome-win64/chrome.exe`;
const exe = existsSync(chromium.executablePath()) ? undefined : fallback;

let failures = 0;
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? "✓" : "✗"} ${what}`);
  if (!ok) failures++;
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function poll<T>(fn: () => Promise<T>, ok: (v: T) => boolean, ms = 20000): Promise<T> {
  const end = Date.now() + ms;
  let v = await fn();
  while (!ok(v) && Date.now() < end) {
    await wait(500);
    v = await fn();
  }
  return v;
}

const outboxKeys = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string[]>((res) => {
        const q = indexedDB.open("brasa");
        q.onsuccess = () => {
          const st = q.result.transaction("kv").objectStore("kv");
          const k = st.get(localStorage.getItem("brasa:last-uid") + ":outbox");
          k.onsuccess = () => res(Object.keys(k.result ?? {}));
          k.onerror = () => res([]);
        };
        q.onerror = () => res([]);
      }),
  );

const browser = await chromium.launch({ executablePath: exe });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
page.on("pageerror", (e) => console.log("  erro na página:", e.message));

try {
  // 1. Login e instalação do service worker (com rede)
  await page.goto(`${BASE}/login`);
  await page.fill('input[name="login"]', LOGIN);
  await page.fill('input[name="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`);
  await page.getByText("Hoje").first().waitFor({ timeout: 20000 });
  await page.evaluate(() => navigator.serviceWorker.ready);
  const cached = await poll(
    () =>
      page.evaluate(async () => {
        const keys = await (await caches.open("brasa-v1")).keys();
        return keys.filter((r) => !new URL(r.url).pathname.startsWith("/_next")).length;
      }),
    (n) => n >= 33,
    60000,
  );
  check(cached >= 33, `service worker guardou as páginas (${cached})`);
  await page.reload(); // passa a ser controlada pelo service worker
  check(
    await page.evaluate(() => !!navigator.serviceWorker.controller),
    "página controlada pelo SW",
  );

  // 2. Sem internet: abrir do zero e navegar pelas abas
  await context.setOffline(true);
  await page.goto(`${BASE}/`);
  await page.getByText("Hoje").first().waitFor({ timeout: 15000 });
  check(true, "Início abre sem internet");
  for (const [label, title] of [
    ["Treinos", "Treinos"],
    ["Progresso", null],
    ["Nutrição", "Nutrição"],
    ["Perfil", "Perfil"],
    ["Início", null],
  ] as const) {
    await page.click(`nav a[aria-label="${label}"]`);
    await page.waitForURL(
      (u) =>
        u.pathname ===
        (label === "Início" ? "/" : `/${label === "Nutrição" ? "nutricao" : label.toLowerCase()}`),
      { timeout: 15000 },
    );
    if (title) await page.locator("h1", { hasText: title }).waitFor({ timeout: 15000 });
    else await page.waitForLoadState("load");
    check(true, `aba ${label} sem internet`);
  }

  // 3. Sem internet: abrir o treino, marcar série e anotar carga
  await page
    .getByRole("link", { name: /Começar treino|Continuar treino|Ver resumo do treino/ })
    .click();
  await page.waitForURL(/\/treino\/\d+/, { timeout: 15000 });
  // Rodadas anteriores podem ter concluído o treino: desfaz para repetir o fluxo.
  const undo = page.getByRole("button", { name: "Desfazer" });
  await page.getByRole("checkbox").first().waitFor({ timeout: 15000 });
  if (await undo.isVisible()) {
    await undo.click();
    await page.getByRole("button", { name: /Finalizar treino/ }).waitFor({ timeout: 10000 });
  }
  const set1 = page.getByRole("checkbox").first();
  await set1.waitFor({ timeout: 15000 });
  await set1.click();
  const load = page.locator('input[aria-label^="Carga série 1"]').first();
  await load.fill("42,5");
  await wait(1500);
  const pending = await outboxKeys(page);
  check(
    pending.some((k) => k.startsWith("s:")),
    `treino na fila do aparelho (${pending.join(", ")})`,
  );
  const banner = await poll(
    () => page.getByRole("status").filter({ hasText: "Sem internet" }).count(),
    (n) => n > 0,
    20000,
  );
  check(banner > 0, "aviso “Sem internet · salvo no aparelho” aparece");

  // Finalizar o treino sem internet (pode pedir confirmação por ter séries faltando)
  await page.getByRole("button", { name: /Finalizar treino/ }).click();
  for (let n = 0; n < 2; n++) {
    const done = page.getByRole("button", { name: /Concluir (treino|mesmo assim)/ });
    if (!(await done.isVisible().catch(() => false))) break;
    await done.click();
    await wait(400);
  }
  await page.getByRole("button", { name: "Desfazer" }).waitFor({ timeout: 10000 });
  check(true, "treino finalizado sem internet");

  // 4. Fechar e reabrir sem internet: nada se perde
  await page.reload();
  await page.locator('input[aria-label^="Carga série 1"]').first().waitFor({ timeout: 15000 });
  check(
    (await page.locator('input[aria-label^="Carga série 1"]').first().inputValue()) === "42,5",
    "carga continua lá depois de reabrir offline",
  );
  check(
    await page.getByRole("button", { name: "Desfazer" }).isVisible(),
    "treino continua concluído depois de reabrir offline",
  );

  // 5. Volta a internet: a fila sobe sozinha
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  const left = await poll(
    () => outboxKeys(page),
    (k) => k.length === 0,
    30000,
  );
  check(left.length === 0, "fila enviada ao Supabase quando a rede voltou");
} catch (e) {
  failures++;
  console.log("✗ falhou:", e instanceof Error ? e.message : e);
  await page.screenshot({ path: "tests/e2e/offline-falha.png" }).catch(() => {});
} finally {
  await browser.close();
}
console.log(failures ? `\n${failures} falha(s)` : "\nTudo certo");
process.exit(failures ? 1 : 0);

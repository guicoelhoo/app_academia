// Teste do modo offline num Chromium de verdade, contra o build de produção local.
// Pré-requisitos: Supabase local (Docker) e `bash scripts/prod-local.sh 3100` rodando.
// Uso: npm run test:offline             (hoje é dia de treino)
//      npm run test:offline -- descanso (hoje é dia de descanso)
// Cria um usuário fictício no banco local e apaga no fim (user.ts); nunca roda contra produção.
// O GitHub roda os dois em todo pull request (.github/workflows/ci.yml).
import { existsSync } from "node:fs";
import { chromium, type Page } from "playwright";
import { createOfflineUser } from "./user";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const kind = process.argv.includes("descanso") ? "descanso" : "treino";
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

const user = await createOfflineUser(kind);
console.log(`Usuário novo, hoje é dia de ${kind}`);
// O Chromium completo, também sem janela: a versão reduzida não é a que as pessoas usam.
const browser = await chromium
  .launch(exe ? { executablePath: exe } : { channel: "chromium" })
  .catch(async (e) => {
    await user.remove();
    throw e;
  });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
page.on("pageerror", (e) => console.log("  erro na página:", e.message));
const cspViolations: string[] = [];
page.on("console", (m) => {
  if (/Content Security Policy/i.test(m.text())) cspViolations.push(m.text().slice(0, 160));
});

// O botão principal do Início. Em dia de descanso não há "Começar treino": é "Treinar hoje mesmo
// assim", com o próximo da fila.
const start =
  kind === "treino"
    ? page.getByRole("link", { name: "Começar treino" })
    : page.getByRole("button", { name: "Treinar hoje mesmo assim" });

try {
  // 1. Login e instalação do service worker (com rede)
  await page.goto(`${BASE}/login`);
  await page.fill('input[name="login"]', user.username);
  await page.fill('input[name="password"]', user.password);
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`);
  await start.waitFor({ timeout: 20000 });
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

  // Instalável? (o Lighthouse 12 não tem mais a categoria PWA; esta é a checagem do Chrome)
  const cdp = await context.newCDPSession(page);
  // O Playwright roda em janela anônima, onde nada é instalável: esse aviso não conta.
  const installabilityErrors = (
    (await cdp.send("Page.getInstallabilityErrors")) as {
      installabilityErrors: { errorId: string }[];
    }
  ).installabilityErrors.filter((e) => e.errorId !== "in-incognito");
  check(
    installabilityErrors.length === 0,
    `Chrome considera o app instalável${installabilityErrors.length ? ": " + installabilityErrors.map((e) => e.errorId).join(", ") : ""}`,
  );

  // 2. Sem internet: abrir do zero e navegar pelas abas
  await context.setOffline(true);
  await page.goto(`${BASE}/`);
  await start.waitFor({ timeout: 15000 });
  check(true, "Início abre sem internet");
  for (const [label, title] of [
    ["Treinos", "Treinos"],
    ["Amigos", "Amigos"],
    ["Progresso", "Progresso"],
    ["Nutrição", "Nutrição"],
    ["Início", null],
  ] as const) {
    await page.getByRole("navigation").getByRole("link", { name: label }).click();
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

  // 3. Sem internet: abrir o treino, marcar série e anotar carga.
  await start.click({ timeout: 15000 });
  await page.waitForURL(/\/treino\/\d+/, { timeout: 15000 });
  await page.getByRole("button", { name: /^Aquecimento/ }).waitFor({ timeout: 15000 });
  // Só um exercício fica aberto: vai ao primeiro com carga e repetições.
  const openFirst = async () => {
    const row = page.locator('section[id^="item-"]').nth(1).getByRole("button").first();
    if ((await row.getAttribute("aria-expanded")) !== "true") await row.click();
  };
  await openFirst();
  const set1 = page.getByRole("checkbox").first();
  await set1.waitFor({ timeout: 15000 });
  await set1.click();
  await openFirst(); // marcar a última série que faltava abre o próximo exercício
  const load = page.locator('input[aria-label^="Carga série 1"]').first();
  await load.fill("42,5");
  await page.locator('input[aria-label^="Repetições série 1"]').first().fill("6");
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
  // O resumo abre por cima ao concluir: fecha para seguir o fluxo.
  await page.locator('dialog[open][aria-label="Treino concluído"]').waitFor({ timeout: 10000 });
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Desfazer" }).waitFor({ timeout: 10000 });
  check(true, "treino finalizado sem internet");

  // 4. Fechar e reabrir sem internet: nada se perde
  await page.reload();
  await page.getByRole("button", { name: /^Aquecimento/ }).waitFor({ timeout: 15000 });
  await openFirst(); // treino concluído abre com tudo fechado
  await page.locator('input[aria-label^="Carga série 1"]').first().waitFor({ timeout: 15000 });
  check(
    (await page.locator('input[aria-label^="Carga série 1"]').first().inputValue()) === "42,5",
    "carga continua lá depois de reabrir offline",
  );
  check(
    (await page.locator('input[aria-label^="Repetições série 1"]').first().inputValue()) === "6",
    "repetições anotadas continuam lá depois de reabrir offline",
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

  const addCup = async () => {
    if (new URL(page.url()).pathname !== "/nutricao") {
      await page.goto(`${BASE}/nutricao`);
      await page.locator("h1", { hasText: "Nutrição" }).waitFor({ timeout: 15000 });
    }
    await page.click('button[aria-label="Adicionar um copo"]');
    await wait(800);
  };
  const hasDaily = (k: string[]) => k.some((x) => x.startsWith("d:"));

  // 6. Envio recusado pelo banco (ex.: coluna que não existe mais) não trava a fila
  let refused = 0;
  await context.route("**/rest/v1/daily_logs*", (route) =>
    route.request().method() === "POST" && ++refused
      ? route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ code: "PGRST204", message: "coluna inexistente" }),
        })
      : route.continue(),
  );
  await addCup();
  const afterBad = await poll(
    () => outboxKeys(page),
    (k) => !hasDaily(k),
    15000,
  );
  check(
    refused > 0 && !hasDaily(afterBad),
    `envio recusado (400) é descartado e não trava a fila (${refused}×)`,
  );
  await context.unroute("**/rest/v1/daily_logs*");

  // 7. Erro 500 na checagem da sessão (ex.: projeto pausado) não desloga nem apaga a fila
  await context.route("**/rest/v1/**", (route) =>
    route.request().method() === "GET" ? route.continue() : route.abort("failed"),
  );
  let auth500 = 0;
  await context.route(
    "**/auth/v1/user*",
    (route) =>
      ++auth500 &&
      route.fulfill({ status: 500, contentType: "application/json", body: '{"message":"erro"}' }),
  );
  await addCup();
  check(hasDaily(await outboxKeys(page)), "água pendente na fila");
  await page.reload();
  await page.locator("h1", { hasText: "Nutrição" }).waitFor({ timeout: 15000 });
  await wait(3000);
  check(
    auth500 > 0 && new URL(page.url()).pathname === "/nutricao",
    `erro 500 da sessão não manda para o login (${auth500}×)`,
  );
  check(hasDaily(await outboxKeys(page)), "fila continua no aparelho depois do erro 500");
  await context.unroute("**/auth/v1/user*");
  await context.unroute("**/rest/v1/**");
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  const drained = await poll(
    () => outboxKeys(page),
    (k) => k.length === 0,
    30000,
  );
  check(drained.length === 0, "fila sobe quando o servidor volta");

  // 8. Sair da conta sem internet com algo pendente: não sai e não apaga nada
  await context.setOffline(true);
  await addCup();
  await page.getByRole("navigation").getByRole("link", { name: "Início" }).click();
  // As duas telas têm este atalho: sem esperar a troca, o clique pode ficar preso no da que sai.
  await page.locator("h1", { hasText: "Nutrição" }).waitFor({ state: "hidden", timeout: 15000 });
  await page.getByRole("link", { name: "Perfil e configurações" }).click({ timeout: 15000 });
  await page.waitForURL((u) => u.pathname === "/perfil", { timeout: 15000 });
  await page.getByRole("button", { name: "Configurações" }).click();
  await page.getByRole("button", { name: "Sair da conta" }).click();
  await wait(2500);
  check(
    new URL(page.url()).pathname === "/perfil",
    "sem internet e com pendência, não sai da conta",
  );
  check(hasDaily(await outboxKeys(page)), "fila preservada ao tentar sair sem internet");
  await page.keyboard.press("Escape");
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await poll(
    () => outboxKeys(page),
    (k) => k.length === 0,
    30000,
  );

  // 9. Com internet e fila vazia: sai e apaga o que o app guardou no aparelho
  await page.getByRole("button", { name: "Configurações" }).click();
  await page.getByRole("button", { name: "Sair da conta" }).click();
  await page.waitForURL((u) => u.pathname === "/login", { timeout: 15000 });
  const left2 = await page.evaluate(
    () =>
      new Promise<number>((res) => {
        const q = indexedDB.open("brasa");
        q.onsuccess = () => {
          const k = q.result.transaction("kv").objectStore("kv").count();
          k.onsuccess = () => res(k.result);
        };
        q.onerror = () => res(0);
      }),
  );
  check(left2 === 0, "ao sair, nada do usuário fica no aparelho");

  check(
    cspViolations.length === 0,
    `nenhuma violação da CSP${cspViolations.length ? ": " + cspViolations[0] : ""}`,
  );
} catch (e) {
  failures++;
  console.log("✗ falhou:", e instanceof Error ? e.message : e);
  await page.screenshot({ path: `tests/e2e/offline-falha-${kind}.png` }).catch(() => {});
} finally {
  await browser.close();
  await user.remove();
}
console.log(failures ? `\n${failures} falha(s)` : "\nTudo certo");
process.exit(failures ? 1 : 0);

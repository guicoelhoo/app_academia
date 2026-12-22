// Lembrete de treino, lado do aparelho: pede permissão, cadastra este aparelho no banco e guarda o
// horário e os dias. O envio é do servidor (src/lib/reminders.ts).
import { isInstalled, isIOS } from "./install";
import { supabaseBrowser } from "./supabase/client";

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

export type DeviceSettings = {
  /** "HH:MM" */
  time: string;
  /** 0 = domingo ... 6 = sábado */
  days: number[];
  enabled: boolean;
};

/** Sem as chaves no servidor, a tela some em vez de prometer o que não funciona. */
export const reminderConfigured = () => PUBLIC_KEY !== "";

/**
 * ok: dá para ligar. install: iPhone fora da Tela de Início (lá o aviso só existe no app
 * instalado, iOS 16.4 ou mais novo). unsupported: este navegador não tem aviso.
 */
export function pushSupport(): "ok" | "install" | "unsupported" {
  if (isIOS() && !isInstalled()) return "install";
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window
    ? "ok"
    : "unsupported";
}

const keyBytes = (b64: string) => {
  const raw = atob(
    (b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"),
  );
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/** O service worker só existe depois do login, em produção; sem ele não há aviso. */
async function registration() {
  const ready = navigator.serviceWorker.ready;
  const timeout = new Promise<never>((_, no) => setTimeout(() => no(new Error("sw")), 8000));
  return Promise.race([ready, timeout]);
}

export async function currentSubscription() {
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}

/** O que está salvo para este aparelho, ou null se ele não está cadastrado. */
export async function loadSettings(): Promise<DeviceSettings | null> {
  const sub = await currentSubscription();
  if (!sub) return null;
  const { data } = await supabaseBrowser()
    .from("push_devices")
    .select("remind_at, days, enabled")
    .eq("endpoint", sub.endpoint)
    .maybeSingle();
  if (!data) return null;
  return {
    time: String(data.remind_at).slice(0, 5),
    days: (data.days as number[]) ?? [],
    enabled: !!data.enabled,
  };
}

/** Algum aparelho da pessoa já recebe o lembrete; null se não deu para saber (sem internet). */
export async function reminderOn(): Promise<boolean | null> {
  const { data, error } = await supabaseBrowser()
    .from("push_devices")
    .select("enabled")
    .eq("enabled", true)
    .limit(1);
  return error ? null : data.length > 0;
}

async function save(sub: PushSubscription, s: DeviceSettings) {
  const k = sub.toJSON().keys;
  if (!k?.p256dh || !k.auth) throw new Error("sem chaves do aparelho");
  const { error } = await supabaseBrowser().rpc("save_push_device", {
    p_endpoint: sub.endpoint,
    p_p256dh: k.p256dh,
    p_auth: k.auth,
    p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo",
    p_remind_at: `${s.time}:00`,
    p_days: s.days,
    p_enabled: s.enabled,
  });
  if (error) throw error;
}

/** Liga: precisa vir de um toque (o iPhone exige). Devolve false se a pessoa negou. */
export async function enableReminder(s: DeviceSettings) {
  if ((await Notification.requestPermission()) !== "granted") return false;
  const reg = await registration();
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(PUBLIC_KEY),
    }));
  await save(sub, s);
  return true;
}

export async function updateReminder(s: DeviceSettings) {
  const sub = await currentSubscription();
  if (sub) await save(sub, s);
}

/** Desliga: tira do banco e cancela o aviso deste aparelho. */
export async function disableReminder() {
  const sub = await currentSubscription();
  if (!sub) return;
  await supabaseBrowser().from("push_devices").delete().eq("endpoint", sub.endpoint);
  await sub.unsubscribe();
}

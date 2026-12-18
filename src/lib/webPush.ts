// Envio de verdade (biblioteca web-push). Só no servidor; as chaves ficam nas variáveis da Vercel.
import "server-only";
import { sendNotification, setVapidDetails } from "web-push";
import type { Sender } from "./reminders";

let ready = false;
function setup() {
  if (ready) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  // O contato do VAPID pode ser um endereço de site: não precisa expor e-mail de ninguém.
  const subject = process.env.VAPID_SUBJECT ?? "https://brasa-two-rosy.vercel.app";
  setVapidDetails(subject, pub, priv);
  return (ready = true);
}

export const pushConfigured = () => setup();

export const sendWebPush: Sender = async (to, payload) => {
  if (!setup()) throw new Error("sem chaves VAPID");
  try {
    await sendNotification(to, payload, { TTL: 60 * 60, urgency: "normal" });
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    // 404 e 410: o aparelho cancelou ou desinstalou o app. Não adianta insistir.
    if (status === 404 || status === 410) return { gone: true };
    throw e;
  }
};

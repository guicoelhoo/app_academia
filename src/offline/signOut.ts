"use client";
// Sair da conta sem perder nada: primeiro envia o que falta; só então apaga o que o app guardou
// neste aparelho e encerra a sessão. Sem internet, com registros pendentes, não sai.
import { signOut } from "../../app/(auth)/actions";
import { toast } from "@/components/Toast";
import { flushNow } from "@/store/logs";
import { clearDevice } from "./device";

const isRedirect = (e: unknown) =>
  typeof e === "object" &&
  e != null &&
  "digest" in e &&
  String(e.digest).startsWith("NEXT_REDIRECT");

export async function signOutSafely() {
  if (!(await flushNow())) {
    toast("Há registros que ainda não subiram. Conecte à internet antes de sair.");
    return;
  }
  // Com a fila vazia, apagar a cópia do aparelho não perde nada.
  await clearDevice();
  try {
    await signOut();
  } catch (e) {
    if (isRedirect(e)) throw e; // o redirect do Next é lançado de propósito
    toast("Sem conexão. Tente sair de novo com internet.");
  }
}

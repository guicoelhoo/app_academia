"use client";
// Sair da conta sem perder nada: primeiro envia o que falta; só então apaga o que o app guardou
// neste aparelho e encerra a sessão. Sem internet, com registros pendentes, não sai.
import { signOut } from "../../app/(auth)/actions";
import { toast } from "@/components/Toast";
import { flushNow, resetLogs } from "@/store/logs";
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
  // Com a fila vazia, apagar a cópia do aparelho não perde nada. Antes, para os timers do store,
  // senão uma gravação atrasada recriaria a cópia depois da limpeza.
  resetLogs();
  await clearDevice();
  try {
    await signOut();
  } catch (e) {
    if (isRedirect(e)) throw e; // o redirect do Next é lançado de propósito
    // Nada se perdeu (a fila estava vazia): recarrega para o app voltar a ler a conta.
    toast("Sem conexão. Tente sair de novo com internet.");
    setTimeout(() => window.location.reload(), 1500);
  }
}

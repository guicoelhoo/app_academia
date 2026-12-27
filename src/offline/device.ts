"use client";
// O que fica guardado no aparelho (IndexedDB), sempre separado por usuário:
//   <uid>:account  perfil e programa ativo (para abrir sem internet)
//   <uid>:logs     cópia dos registros (a tela aparece na hora, antes da rede)
//   <uid>:outbox   gravações que ainda não chegaram ao Supabase
//   <uid>:primeiro-acesso, <uid>:montar, <uid>:importar   respostas pela metade (apagadas ao terminar)
// Ao sair da conta, tudo é apagado.
import { clear, createStore, del, get, set, type UseStore } from "idb-keyval";

/** Respostas ainda não salvas do primeiro acesso e do montador. */
export const DRAFT = { answers: "primeiro-acesso", plan: "montar", sheet: "importar" } as const;

let db: UseStore | null = null;
const store = () => (db ??= createStore("brasa", "kv"));
const ok = () => typeof indexedDB !== "undefined";

export async function readDevice<T>(uid: string, key: string): Promise<T | undefined> {
  if (!ok()) return undefined;
  try {
    return await get<T>(`${uid}:${key}`, store());
  } catch {
    return undefined;
  }
}

export async function writeDevice(uid: string, key: string, value: unknown) {
  if (!ok()) return;
  try {
    await set(`${uid}:${key}`, value, store());
  } catch {
    // Sem espaço ou modo privado: o app segue funcionando só com a rede.
  }
}

export async function dropDevice(uid: string, key: string) {
  if (!ok()) return;
  try {
    await del(`${uid}:${key}`, store());
  } catch {}
}

/** Apaga tudo o que o app guardou neste aparelho (ao sair da conta). */
export async function clearDevice() {
  if (!ok()) return;
  try {
    await clear(store());
  } catch {}
  try {
    localStorage.removeItem(LAST_UID);
    localStorage.removeItem(SEEN);
  } catch {}
}

// Último usuário que abriu o app: permite abrir sem internet mesmo se a sessão não puder ser lida.
const LAST_UID = "brasa:last-uid";
export const rememberUser = (uid: string) => {
  try {
    localStorage.setItem(LAST_UID, uid);
  } catch {}
};
export const lastUser = () => {
  try {
    return localStorage.getItem(LAST_UID);
  } catch {
    return null;
  }
};

// Primeiros passos já feitos que só o servidor sabe (lembrete e amigo): lido antes de desenhar.
const SEEN = "brasa:passos";
export type Seen = {
  friend: boolean;
  reminder: boolean;
  /** Dia da última publicação para os amigos, para o Início não pedir de novo. */
  posted?: string;
};
export function readSeen(uid: string): Seen {
  try {
    const s = JSON.parse(localStorage.getItem(SEEN) ?? "null");
    if (s?.uid === uid) return { friend: !!s.friend, reminder: !!s.reminder, posted: s.posted };
  } catch {}
  return { friend: false, reminder: false };
}
export function writeSeen(uid: string, seen: Seen) {
  try {
    localStorage.setItem(SEEN, JSON.stringify({ uid, ...seen }));
  } catch {}
}

/** Pede ao navegador para não apagar os dados guardados quando faltar espaço. */
export function askPersistentStorage() {
  try {
    void navigator.storage?.persist?.();
  } catch {}
}

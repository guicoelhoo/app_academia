"use client";
// Aviso curto no topo da tela ("Recorde de carga…", "Treino concluído").
import { create } from "zustand";
import { cx } from "./ui/primitives";

const useToastStore = create<{ msg: string | null; id: number }>(() => ({ msg: null, id: 0 }));
let timer: ReturnType<typeof setTimeout> | null = null;

export function toast(msg: string) {
  const id = Date.now();
  useToastStore.setState({ msg, id });
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => useToastStore.setState({ msg: null }), 2400);
}

export function Toaster() {
  const msg = useToastStore((s) => s.msg);
  return (
    <div
      role="status"
      aria-live="polite"
      className={cx(
        "fixed top-[calc(var(--safe-t)+12px)] left-1/2 z-[90] max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-2xl bg-[#F4F4F5] px-4 py-3 text-[15px] font-bold text-bg shadow-[0_10px_30px_rgb(0_0_0/0.5)] transition-[transform,opacity] duration-300",
        msg ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-[140%] opacity-0",
      )}
    >
      {msg}
    </div>
  );
}

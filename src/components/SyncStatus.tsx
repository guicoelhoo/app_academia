"use client";
// Aviso discreto acima da barra: só aparece quando há registros guardados no aparelho que ainda
// não chegaram à conta (sem internet). Some sozinho quando tudo sobe.
import { useLogs } from "@/store/logs";

export function SyncStatus({ withNav }: { withNav: boolean }) {
  const sync = useLogs((s) => s.sync);
  if (sync !== "local") return null;
  return (
    <div
      role="status"
      className={
        "pointer-events-none fixed left-1/2 z-30 -translate-x-1/2 rounded-full border border-line-2 bg-[#161618] px-3.5 py-1.5 text-[13px] font-semibold whitespace-nowrap text-ink-2 " +
        (withNav ? "bottom-[calc(96px+var(--safe-b))]" : "bottom-[calc(16px+var(--safe-b))]")
      }
    >
      <span className="mr-2 inline-block size-1.5 -translate-y-px rounded-full bg-[#FBBF24]" />
      Sem internet · salvo no aparelho
    </div>
  );
}

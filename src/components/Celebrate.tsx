"use client";
// Comemoração de recorde: faixa laranja com brasas subindo. Some sozinha e não bloqueia o treino.
// Com "reduzir movimento" ligado no aparelho, a faixa aparece sem animação (globals.css).
import { useEffect } from "react";
import { FlameIcon } from "./ui/Icon";

export type Party = { id: number; title: string; text: string } | null;

// Posições fixas, para a tela não mudar entre renderizações.
const SPARKS = Array.from({ length: 18 }, (_, n) => ({
  left: (n * 37 + 11) % 100,
  size: 4 + ((n * 7) % 7),
  delay: ((n * 13) % 9) * 60,
  drift: ((n * 29) % 60) - 30,
}));

export function Celebrate({ party, setParty }: { party: Party; setParty: (p: Party) => void }) {
  useEffect(() => {
    if (!party) return;
    const t = setTimeout(() => setParty(null), 4000);
    return () => clearTimeout(t);
  }, [party, setParty]);

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-[calc(var(--safe-t)+84px)] z-[60] mx-auto max-w-[520px] px-4"
      role="status"
    >
      {party ? (
        <div key={party.id} className="celebrate relative">
          <div aria-hidden="true" className="absolute inset-x-0 bottom-1/2 h-0">
            {SPARKS.map((s, n) => (
              <i
                key={n}
                className="spark absolute bottom-0 rounded-full bg-acc"
                style={
                  {
                    left: `${s.left}%`,
                    width: s.size,
                    height: s.size,
                    animationDelay: `${s.delay}ms`,
                    "--drift": `${s.drift}px`,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
          <div className="relative grid grid-cols-[44px_1fr] items-center gap-3 rounded-[20px] bg-acc px-4 py-3.5 text-white shadow-[var(--shadow-float)]">
            <span className="grid size-11 place-items-center rounded-full bg-white">
              <FlameIcon size={28} />
            </span>
            <span className="grid">
              <b className="display text-[26px]">{party.title}</b>
              <span className="font-semibold">{party.text}</span>
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

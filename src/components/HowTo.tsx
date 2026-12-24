"use client";
// Itens de aquecimento, alongamento e mobilidade: a linha de marcar com "Como fazer" ao lado, e a
// folha que explica o movimento, com o modelo 3D quando o acervo tem o mesmo movimento.
import { useState, type ReactNode } from "react";
import { howTo, itemText, splitText, type Move } from "@/domain/howTo";
import type { MuscleGroup } from "@/domain/program/schema";
import { BottomSheet } from "./BottomSheet";
import { MoveArt } from "./ExerciseArt";
import { CheckRow, Tabs } from "./ui/primitives";

/** Texto e folha próprios, no lugar dos achados pelo nome (séries leves antes do exercício). */
export type HowToOverride = { label: string; sub: string; title: string; body: ReactNode };

/** Folha única da tela: `open(texto)` abre, e `row` diz o que a linha mostra. */
export function useHowTo(
  groups?: readonly MuscleGroup[],
  override?: (text: string) => HowToOverride | null,
) {
  const [text, setText] = useState<string | null>(null);
  const over = text ? override?.(text) : null;
  const moves = text && !over ? howTo(text, groups) : [];
  const row = (x: string) => {
    const o = override?.(x);
    return {
      ...(o ? { label: o.label, sub: o.sub } : itemText(x)),
      onHowTo: o || howTo(x, groups).length ? () => setText(x) : undefined,
    };
  };
  const sheet = (
    <BottomSheet
      open={text != null}
      onClose={() => setText(null)}
      title={over?.title ?? (moves.length === 1 ? moves[0].title : "Como fazer")}
    >
      {over ? over.body : text ? <Moves key={text} text={text} moves={moves} /> : null}
    </BottomSheet>
  );
  return { row, sheet };
}

function Moves({ text, moves }: { text: string; moves: Move[] }) {
  const [id, setId] = useState(moves[0]?.id);
  const m = moves.find((x) => x.id === id) ?? moves[0];
  const split = splitText(text, moves.length);
  if (!m) return null;
  return (
    <div className="grid gap-4">
      <p className="text-sm text-mute">
        {text}
        {split ? `. ${split}` : ""}
      </p>
      {moves.length > 1 ? (
        <div className="overflow-x-auto">
          <Tabs
            label="Movimento"
            value={m.id}
            onChange={setId}
            options={moves.map((x) => [x.id, x.tab] as const)}
          />
        </div>
      ) : null}
      {moves.length > 1 ? <h3 className="text-lg">{m.title}</h3> : null}
      {/* Um modelo aberto por vez: cada um ocupa a placa de vídeo do celular. */}
      {m.model ? <MoveArt key={m.id} model={m.model} name={m.title} /> : null}
      <Steps steps={m.steps} />
      <p className="text-sm text-mute">{m.tip}</p>
    </div>
  );
}

export function Steps({ steps }: { steps: string[] }) {
  return (
    <ol className="grid gap-3">
      {steps.map((x, n) => (
        <li key={x} className="grid grid-cols-[24px_1fr] items-baseline gap-2">
          <span className="display text-2xl leading-6 text-acc-ink" aria-hidden>
            {n + 1}
          </span>
          <span>{x}</span>
        </li>
      ))}
    </ol>
  );
}

export function HowToButton({ of, onClick }: { of: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Como fazer: ${of}`}
      className="press min-h-11 flex-none text-sm font-bold whitespace-nowrap text-acc-ink"
    >
      Como fazer
    </button>
  );
}

/** Linha de marcar com "Como fazer" ao lado. O botão continua ativo em treino só para consulta. */
export function HowToRow({
  label,
  sub,
  onHowTo,
  checked,
  onToggle,
  disabled,
}: {
  label: string;
  sub?: string;
  onHowTo?: () => void;
  checked: boolean;
  onToggle: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <CheckRow
          checked={checked}
          onToggle={onToggle}
          label={label}
          sub={sub}
          disabled={disabled}
        />
      </div>
      {onHowTo ? <HowToButton of={label} onClick={onHowTo} /> : null}
    </div>
  );
}

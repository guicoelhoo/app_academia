"use client";
// Folha que sobe de baixo. Fecha com Esc, no fundo escuro ou no "Fechar"; o foco entra na folha
// ao abrir e volta para quem a abriu ao fechar. Usa <dialog> nativo (foco preso e camada superior).
import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./ui/Icon";

export function BottomSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const isOpen = useRef(open);

  useEffect(() => {
    isOpen.current = open;
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      // O evento "close" chega depois; se quem fechou foi o próprio app (open virou false),
      // não avisa de novo, senão uma folha que abre outra fecharia as duas.
      onClose={() => {
        if (isOpen.current) onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // clique no fundo
      }}
      aria-label={title}
      className="sheet fixed inset-x-0 top-auto bottom-0 m-0 mx-auto max-h-[88dvh] w-full max-w-[520px] overflow-y-auto rounded-t-[26px] border border-b-0 border-line-2 bg-[#161618] p-0 text-ink backdrop:bg-black/55"
    >
      <div className="grid gap-3.5 px-[18px] pt-2.5 pb-[calc(22px+var(--safe-b))]">
        <span
          className="mb-1 h-[5px] w-10 justify-self-center rounded-full bg-dim"
          aria-hidden="true"
        />
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-[21px]">{title}</h3>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="press -mr-2 grid size-11 place-items-center rounded-full text-ink-2"
          >
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

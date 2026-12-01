"use client";
// Semana de domingo a sábado. Ponto cinza = treino programado; laranja = feito.
import { addDays, parseISO } from "@/domain/dates";
import { DOW, MONTHS } from "@/domain/format";
import { Icon } from "./ui/Icon";
import { cx } from "./ui/primitives";

export type CalendarDay = { scheduled?: boolean; done?: boolean; label?: string };

function rangeLabel(sunday: string) {
  const a = parseISO(sunday),
    b = parseISO(addDays(sunday, 6));
  const m = (d: Date) => MONTHS[d.getMonth()].slice(0, 3);
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()} – ${b.getDate()} de ${m(b)}`
    : `${a.getDate()} de ${m(a)} – ${b.getDate()} de ${m(b)}`;
}

export function WeeklyCalendar({
  sunday,
  today,
  selected,
  dayInfo,
  onSelect,
  onShiftWeek,
}: {
  /** Domingo da semana exibida (ISO). */
  sunday: string;
  today: string;
  selected: string;
  dayInfo: (iso: string) => CalendarDay;
  onSelect: (iso: string) => void;
  onShiftWeek: (delta: -1 | 1) => void;
}) {
  return (
    <section aria-label="Semana">
      <div className="mb-1.5 flex items-center justify-between text-sm font-semibold text-mute">
        <button
          className="press grid size-11 place-items-center rounded-full"
          onClick={() => onShiftWeek(-1)}
          aria-label="Semana anterior"
        >
          <Icon name="left" />
        </button>
        <span>{rangeLabel(sunday)}</span>
        <button
          className="press grid size-11 place-items-center rounded-full"
          onClick={() => onShiftWeek(1)}
          aria-label="Próxima semana"
        >
          <Icon name="right" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {DOW.map((dw, n) => {
          const iso = addDays(sunday, n);
          const info = dayInfo(iso);
          const isSel = iso === selected,
            isToday = iso === today;
          return (
            <button
              key={iso}
              onClick={() => onSelect(iso)}
              aria-pressed={isSel}
              aria-label={`${dw} ${parseISO(iso).getDate()}${info.label ? ", " + info.label : ""}${info.done ? ", concluído" : ""}`}
              className={cx(
                "press grid justify-items-center gap-2 rounded-2xl pt-2 pb-2.5",
                isSel ? "text-ink" : isToday ? "text-ink-2" : "text-dim",
              )}
            >
              <span className="text-sm font-semibold lowercase">{dw}</span>
              <span
                className={cx(
                  "grid size-[42px] place-items-center rounded-full text-[22px] font-extrabold tracking-tight max-[380px]:size-9 max-[380px]:text-[19px]",
                  isSel ? "bg-ink text-bg" : isToday && "shadow-[inset_0_0_0_1.5px_var(--dim)]",
                )}
              >
                {parseISO(iso).getDate()}
              </span>
              <span
                className={cx(
                  "size-[5px] rounded-full",
                  info.done ? "bg-acc" : info.scheduled ? "bg-dim" : "bg-transparent",
                )}
              />
            </button>
          );
        })}
      </div>
    </section>
  );
}

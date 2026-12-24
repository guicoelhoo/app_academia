"use client";
// Lista "Fazer outro treino hoje": troca o treino ativo do dia por outro da semana que ainda não
// foi feito. O do dia continua na fila, no próximo dia de treino. Com `past`, registra um treino feito
// num dia que já passou.
import { useRouter } from "next/navigation";
import { programDow } from "@/domain/dates";
import { codeAt, weekOf } from "@/domain/program/calendar";
import { DOW_P, fmt } from "@/domain/format";
import { pastOptions, swapOptions } from "@/domain/schedule";
import { startDay } from "@/domain/timing";
import type { Training } from "@/store/useTraining";
import { Icon } from "./ui/Icon";

export function SwapList({
  t,
  past,
  onPick,
}: {
  t: Training;
  /** Registrar num dia passado, em vez de trocar o treino de hoje. */
  past?: string;
  onPick: () => void;
}) {
  const router = useRouter();
  const { program, logs, today } = t;
  const opts = past
    ? pastOptions(program, t.start, logs.sessions, t.schedule, past)
    : swapOptions(program, logs.sessions, t.schedule, t.todayIdx >= 0);
  if (!opts.length)
    return (
      <p className="text-mute">
        Sem outro treino para hoje: os desta semana já foram feitos, ou você já concluiu um treino
        hoje.
      </p>
    );

  const sub = (i: number) => {
    if (t.leftOpen.includes(i))
      return `Semana ${weekOf(i) + 1} · Ficou sem concluir em ${fmt(startDay(logs.sessions[i])!)}`;
    const when = t.schedule.dateOf(i);
    const wk = `Semana ${weekOf(i) + 1}`;
    return when
      ? `${wk} · Previsto para ${DOW_P[programDow(when)]}, ${fmt(when)}`
      : `${wk} · Bônus`;
  };

  return (
    <div className="grid gap-2">
      <p className="text-sm text-mute">
        {past
          ? "Qual treino você fez? Na próxima tela, marque as séries e anote as cargas."
          : "Um treino por dia. O que estava previsto para hoje passa para o próximo dia de treino."}
      </p>
      {opts.map((i) => {
        const tpl = program.templates[codeAt(program, i)!];
        return (
          <button
            key={i}
            onClick={() => {
              if (!past) logs.setMakeup({ date: today, idx: i });
              onPick();
              router.push(past ? `/treino/${i}?em=${past}` : `/treino/${i}`);
            }}
            className="press grid w-full grid-cols-[1fr_auto] items-center gap-3 border-t border-line py-3 text-left"
          >
            <span>
              <b className="font-bold">{tpl.name}</b>
              <small className="block text-xs text-mute">{sub(i)}</small>
            </span>
            <Icon name="right" size={20} className="text-mute" />
          </button>
        );
      })}
    </div>
  );
}

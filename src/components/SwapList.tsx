"use client";
// Lista "Fazer outro treino hoje": troca o treino ativo do dia por outro da semana que ainda não
// foi feito. O do dia que ficar para trás pode ser recuperado depois, num dia de descanso.
import { useRouter } from "next/navigation";
import { codeAt } from "@/domain/program/calendar";
import { DOW_P, fmt } from "@/domain/format";
import { swapOptions } from "@/domain/training";
import type { Training } from "@/store/useTraining";
import { Icon } from "./ui/Icon";

export function SwapList({ t, onPick }: { t: Training; onPick: () => void }) {
  const router = useRouter();
  const { program, logs, today, todayIdx } = t;
  const opts = swapOptions(program, logs.sessions, todayIdx, today, logs.makeup);
  if (!opts.length)
    return (
      <p className="text-mute">
        Sem outro treino para hoje: os desta semana já foram feitos, ou você já concluiu um treino
        hoje.
      </p>
    );

  const sub = (i: number) => {
    const when = `${DOW_P[i % 7]}, ${fmt(t.dateOf(i))}`;
    if (i === todayIdx) return "Treino previsto para hoje";
    return i < todayIdx ? `Ficou faltando · ${when}` : `Previsto para ${when}`;
  };

  return (
    <div className="grid gap-2">
      <p className="text-sm text-mute">
        Um treino por dia. O treino previsto para hoje, se ficar para trás, pode ser recuperado num
        dia de descanso.
      </p>
      {opts.map((i) => {
        const tpl = program.templates[codeAt(program, i)!];
        return (
          <button
            key={i}
            onClick={() => {
              logs.setMakeup(i === todayIdx ? null : { date: today, idx: i });
              onPick();
              router.push(`/treino/${i}`);
            }}
            className="press grid w-full grid-cols-[1fr_auto] items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-left"
          >
            <span>
              <b className="font-bold">{tpl.name}</b>
              <small className="block text-[13px] text-mute">{sub(i)}</small>
            </span>
            <Icon name="right" size={20} className="text-mute" />
          </button>
        );
      })}
    </div>
  );
}

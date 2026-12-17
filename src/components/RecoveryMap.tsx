"use client";
// Mapa de recuperação: quanto mais laranja, mais o músculo ainda descansa. Embaixo, quais são e se
// o próximo treino usa algum deles.
import { useMemo, useState } from "react";
import { diffDays, programDow } from "@/domain/dates";
import { DOW_P } from "@/domain/format";
import { recovery, restLabel } from "@/domain/insights";
import { codeAt, groupsOf } from "@/domain/program/calendar";
import type { MuscleGroup } from "@/domain/program/schema";
import type { Training } from "@/store/useTraining";
import { MuscleFigure } from "./MuscleFigure";

export function RecoveryMap({ t }: { t: Training }) {
  const { program, logs, schedule } = t;
  // A hora de quando a tela abriu: a estimativa é em horas, não precisa andar.
  const [now] = useState(() => Date.now());
  const list = useMemo(() => recovery(program, logs.sessions, now), [program, logs.sessions, now]);
  const load = Object.fromEntries(list.map((x) => [x.group, 1 - x.ready]));
  const next = schedule.pending[0];
  const code = next != null ? codeAt(program, next) : null;
  // O que ainda vai estar descansando no dia do próximo treino.
  const when = next != null ? t.dateOf(next) : t.today;
  const wait = diffDays(t.today, when);
  const uses = new Set<MuscleGroup>(code ? groupsOf(program, code) : []);
  const busy = list.filter((x) => uses.has(x.group) && x.hoursLeft > wait * 24);
  const day = wait === 0 ? "hoje" : wait === 1 ? "amanhã" : DOW_P[programDow(when)];
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-[auto_1fr] items-center gap-5">
        <span className="flex h-32 gap-2" aria-hidden="true">
          <MuscleFigure groups={[]} view="front" load={load} />
          <MuscleFigure groups={[]} view="back" load={load} />
        </span>
        {list.length ? (
          <ul className="grid gap-1.5 text-sm" aria-label="Músculos que ainda descansam">
            {list.slice(0, 6).map((x) => (
              <li key={x.group} className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">{x.group}</span>
                <span className="text-mute tabular-nums">{restLabel(x.hoursLeft)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-2">Todos os músculos descansados.</p>
        )}
      </div>
      {code && list.length ? (
        <p className="text-sm text-mute">
          {busy.length
            ? `${program.templates[code].name}, ${day}, usa ${busy.map((x) => x.group.toLowerCase()).join(", ")} antes de descansar por completo. Pode render um pouco menos.`
            : `${program.templates[code].name}, ${day}, já pega os músculos dele descansados.`}
        </p>
      ) : null}
      <p className="text-[13px] text-mute">
        Estimativa pelas séries e pelo tempo desde o treino. O que você sente vale mais.
      </p>
    </div>
  );
}

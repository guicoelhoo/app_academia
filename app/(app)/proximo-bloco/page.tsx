"use client";
// Próximo bloco: repetir o treino (trocando o que quiser) ou montar outro. O bloco atual é
// encerrado ao confirmar e fica guardado em Progresso → Blocos anteriores.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { MuscleThumb } from "@/components/MuscleFigure";
import { Icon } from "@/components/ui/Icon";
import { Button, Card, Fold, SectionTitle, cx } from "@/components/ui/primitives";
import { diffDays } from "@/domain/dates";
import { fmt, nf } from "@/domain/format";
import { startLoads, startOptions, withExercises } from "@/domain/nextBlock";
import { exerciseList } from "@/domain/program/calendar";
import type { WorkoutCode } from "@/domain/program/schema";
import { alternativesFor } from "@/domain/substitutes";
import { doneList } from "@/domain/training";
import { flushNow } from "@/store/logs";
import { useTraining, type Training } from "@/store/useTraining";
import { startNextBlock } from "./actions";

export default function ProximoBloco() {
  const t = useTraining();
  if (!t)
    return (
      <div className="grid gap-5 pt-4" aria-busy="true" aria-label="Carregando">
        <div className="h-14 rounded-full bg-card" />
        <div className="h-72 rounded-card bg-card" />
      </div>
    );
  return <View t={t} />;
}

const short = (name: string) => name.split(" (")[0];

function View({ t }: { t: Training }) {
  const router = useRouter();
  const { program, logs, today } = t;
  const [swaps, setSwaps] = useState<Record<string, string>>({});
  const [picking, setPicking] = useState<{ code: WorkoutCode; id: string } | null>(null);
  const [start, setStart] = useState(() => startOptions(today)[0]);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const next = useMemo(() => withExercises(program, swaps), [program, swaps]);
  const loads = useMemo(() => startLoads(program, logs.sessions, next), [program, logs, next]);
  const done = doneList(program, logs.sessions).length;
  const left = t.schedule.pending.length;
  const codes = [...new Set(program.weekPattern.filter((c): c is WorkoutCode => !!c))];

  async function go() {
    setErr("");
    setBusy(true);
    const stop = (m: string) => {
      setBusy(false);
      setErr(m);
    };
    // As cargas de partida saem do banco: antes, sobe o que ainda está só no aparelho.
    if (!(await flushNow().catch(() => false)))
      return stop("Ainda há registros só neste aparelho. Conecte à internet e tente de novo.");
    const r = await startNextBlock({
      programId: t.programId,
      startDate: start,
      today,
      choice: { kind: "repeat", swaps },
    }).catch(() => ({ ok: false as const, error: "Sem conexão. Tente de novo." }));
    if (!r.ok) return stop(r.error);
    // Recarrega inteiro: a conta e os registros passam a ler o bloco novo.
    window.location.replace("/");
  }

  function pick(id: string, key: string | null) {
    const rest = Object.fromEntries(Object.entries(swaps).filter(([k]) => k !== id));
    setSwaps(key ? { ...rest, [id]: key } : rest);
    setPicking(null);
  }

  const picked = picking
    ? exerciseList(program, picking.code, 0).find((e) => e.id === picking.id)
    : undefined;

  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-[52px_1fr_52px] items-center pt-[calc(var(--safe-t)+8px)]">
        <button
          className="press grid size-[52px] place-items-center rounded-full border border-line-2"
          onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
          aria-label="Voltar"
        >
          <Icon name="back" />
        </button>
        <h1 className="text-center text-[26px]">Próximo bloco</h1>
      </div>

      <p className="text-ink-2">
        {left
          ? `Neste bloco você fez ${done} ${done === 1 ? "treino" : "treinos"} e ${left === 1 ? "falta 1" : `faltam ${left}`}.`
          : `Bloco completo: ${done} treinos feitos.`}{" "}
        Ele fica guardado em Progresso.
      </p>

      <section className="grid gap-3">
        <SectionTitle title="Começa em" size="md" />
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Data de início">
          {startOptions(today).map((d) => {
            const n = diffDays(today, d);
            return (
              <button
                key={d}
                role="radio"
                aria-checked={start === d}
                onClick={() => setStart(d)}
                className={cx(
                  "press grid gap-0.5 rounded-2xl border px-3 py-3 text-left",
                  start === d ? "border-acc bg-acc-soft" : "border-line bg-card",
                )}
              >
                <b>seg, {fmt(d)}</b>
                <small className="text-[13px] text-mute">
                  {n === 0 ? "hoje" : n === 1 ? "amanhã" : `em ${n} dias`}
                </small>
              </button>
            );
          })}
        </div>
      </section>

      <section className="grid gap-3">
        <SectionTitle title="Seus treinos" size="md" />
        <p className="text-sm text-mute">
          O mesmo treino, com a carga de partida calculada pelo que você levantou neste bloco. Toque
          em um exercício para trocar.
        </p>
        {codes.map((code) => (
          <Fold key={code} title={next.templates[code].name}>
            <ul className="grid">
              {exerciseList(next, code, 0).map((e) => (
                <li key={e.id} className="border-t border-line first:border-t-0">
                  <button
                    onClick={() => setPicking({ code, id: e.id })}
                    className="press grid w-full grid-cols-[40px_1fr_auto] items-center gap-3 py-2.5 text-left"
                  >
                    <MuscleThumb group={e.g} size="sm" />
                    <span className="grid leading-tight">
                      <b className="text-[15px] font-semibold">{short(e.name)}</b>
                      <small className="text-[13px] text-mute">
                        {e.p.s} × {e.p.r}
                        {loads[e.id] ? ` · começa com ${nf(loads[e.id], 1)} kg` : ""}
                      </small>
                      {swaps[e.id] ? (
                        <small className="text-[13px] text-acc-2">Trocado</small>
                      ) : null}
                    </span>
                    <Icon name="repeat" size={18} className="text-mute" />
                  </button>
                </li>
              ))}
            </ul>
          </Fold>
        ))}
      </section>

      <Link
        href="/montar?proximo=1"
        className="press grid grid-cols-[1fr_auto] items-center gap-3 rounded-card border border-line bg-card px-5 py-4"
      >
        <span className="grid gap-0.5">
          <b>Montar outro treino</b>
          <small className="text-sm text-mute">
            Outro modelo ou outra quantidade de dias. A nutrição continua a mesma.
          </small>
        </span>
        <Icon name="right" size={20} className="text-mute" />
      </Link>

      {confirm ? (
        <Card>
          <h3 className="text-lg">Encerrar o bloco atual?</h3>
          <p className="text-mute">
            {left === 1
              ? "O treino que falta não será feito. "
              : left
                ? `Os ${left} treinos que faltam não serão feitos. `
                : ""}
            O novo começa em {fmt(start)}. Seus registros ficam guardados.
          </p>
          {err ? <p className="text-sm text-warn">{err}</p> : null}
          <div className="grid grid-cols-2 gap-2.5">
            <Button onClick={() => setConfirm(false)} disabled={busy}>
              Cancelar
            </Button>
            <Button variant="primary" onClick={go} disabled={busy}>
              {busy ? "Criando…" : "Começar"}
            </Button>
          </div>
        </Card>
      ) : (
        <Button variant="primary" size="lg" block onClick={() => setConfirm(true)}>
          Começar próximo bloco
        </Button>
      )}

      <BottomSheet open={picking != null} onClose={() => setPicking(null)} title="Trocar exercício">
        {picking && picked ? (
          <div className="grid gap-3">
            <p className="text-sm text-mute">
              Vale para as 4 semanas do próximo bloco, com as mesmas séries e repetições.
            </p>
            {swaps[picked.id] ? (
              <Button block onClick={() => pick(picked.id, null)}>
                Voltar para {short(picked.name)}
              </Button>
            ) : null}
            <ul className="grid gap-1.5">
              {alternativesFor(
                picked,
                exerciseList(next, picking.code, 0).map((e) => e.name),
              ).map((e) => (
                <li key={e.key}>
                  <button
                    onClick={() => pick(picked.id, e.key)}
                    className="press grid w-full grid-cols-[40px_1fr] items-center gap-3 rounded-xl border border-line bg-card px-3 py-2.5 text-left"
                  >
                    <MuscleThumb group={e.g} size="sm" />
                    <span>
                      <b className="text-[15px] font-semibold">{e.name}</b>
                      <small className="block text-[13px] text-mute">
                        {e.equip}
                        {e.uni ? " · um lado por vez" : ""}
                      </small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </BottomSheet>
    </div>
  );
}

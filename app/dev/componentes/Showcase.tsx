"use client";
// Dados de exemplo só para a vitrine (fixture de desenvolvimento, nunca usada em produção).
import { useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { BottomSheet } from "@/components/BottomSheet";
import { EmptyState } from "@/components/EmptyState";
import { Fab } from "@/components/Fab";
import { FloatingBottomNav } from "@/components/FloatingBottomNav";
import { ProgressRing, RingRow } from "@/components/ProgressRing";
import { RestTimer, type Rest } from "@/components/RestTimer";
import { Bars, GhostBars, StatCard } from "@/components/StatCard";
import { WeeklyCalendar } from "@/components/WeeklyCalendar";
import { WorkoutCard } from "@/components/WorkoutCard";
import { Icon } from "@/components/ui/Icon";
import { Button, Card, CheckRow, Chip, SectionTitle } from "@/components/ui/primitives";
import { addDays, sundayOf } from "@/domain/dates";

const TODAY = "2026-12-02";

export function Showcase() {
  const [sunday, setSunday] = useState(sundayOf(TODAY));
  const [selected, setSelected] = useState(TODAY);
  const [sheet, setSheet] = useState(false);
  const [rest, setRest] = useState<Rest>(null);
  const [checks, setChecks] = useState<Record<string, boolean>>({ a: true });
  const done = new Set(["2026-11-30", "2026-12-01"]);
  const sched = new Set(["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-05", "2026-12-06"]);

  return (
    <div className="mx-auto grid w-full max-w-[520px] gap-6 px-5 pb-[calc(170px+var(--safe-b))]">
      <AppHeader
        title="Componentes"
        streak={3}
        action={
          <button className="press grid size-11 place-items-center rounded-full" aria-label="Menu">
            <Icon name="menu" />
          </button>
        }
      />

      <WeeklyCalendar
        sunday={sunday}
        today={TODAY}
        selected={selected}
        onSelect={setSelected}
        onShiftWeek={(d) => setSunday(addDays(sunday, d * 7))}
        dayInfo={(iso) => ({ scheduled: sched.has(iso), done: done.has(iso) })}
      />

      <RingRow label="Métricas do dia">
        <ProgressRing label="Calorias" value={1450} max={2100} text="1,5k" sub="faltam 650" />
        <ProgressRing label="Volume" value={3200} max={4000} text="3,2k" sub="faltam 800" />
        <ProgressRing label="Séries" value={18} max={18} text="18" sub="completo" />
        <ProgressRing label="Passos" value={4200} max={9000} text="4,2k" sub="faltam 4.800" />
      </RingRow>

      <section className="grid gap-3">
        <SectionTitle title="Meus treinos" aside="5 fichas" />
        <div className="grid grid-cols-2 gap-3">
          <WorkoutCard
            title="Segunda · Upper A"
            subtitle="6 exercícios"
            icons={["cable", "cable", "dumbbell", "dumbbell", "dumbbell", "barbell"]}
            onOpen={() => setSheet(true)}
            onMenu={() => setSheet(true)}
          />
          <WorkoutCard
            title="Quarta · Extra"
            subtitle="6 exercícios · bônus"
            icons={["cable", "dumbbell", "barbell", "machine", "cable", "cardio"]}
            onOpen={() => setSheet(true)}
            onMenu={() => setSheet(true)}
          />
          <WorkoutCard
            title="Café da manhã"
            subtitle="07:00 · 3 opções"
            icons={["egg", "shake", "plate"]}
            thumbTone="food"
            highlighted
            badge={<Chip accent>Ovos</Chip>}
            onOpen={() => setSheet(true)}
          />
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <StatCard title="Séries" value={42} foot="por 2 dias">
          <Bars values={[0, 18, 0, 16, 0, 0, 19, 0, 20, 0, 0, 0, 0, 0, 0]} />
        </StatCard>
        <StatCard title="Duração média" foot="Sem registros">
          <GhostBars />
        </StatCard>
      </div>

      <Card>
        <SectionTitle title="Recuperação" aside="hoje" size="md" />
        <CheckRow
          checked={!!checks.a}
          onToggle={() => setChecks({ ...checks, a: !checks.a })}
          label="Dormi de 7 a 9 h esta noite"
          sub="7 a 9 horas por noite (mire em 8)"
        />
        <CheckRow
          checked={!!checks.b}
          onToggle={() => setChecks({ ...checks, b: !checks.b })}
          label="Série 1"
          sub="8 reps · RPE 7"
        />
      </Card>

      <div className="flex flex-wrap gap-2.5">
        <Button
          variant="primary"
          onClick={() => setRest({ endsAt: Date.now() + 90_000, label: "Puxada frente" })}
        >
          <Icon name="timer" size={20} /> Iniciar descanso
        </Button>
        <Button onClick={() => setSheet(true)}>Abrir folha</Button>
        <Chip>Bônus</Chip>
        <Chip accent>
          <Icon name="check" size={16} strokeWidth={3} /> Concluído
        </Chip>
      </div>

      <Card>
        <EmptyState
          title="Seu programa está sendo preparado"
          body="Assim que ele for cadastrado, seus treinos aparecem aqui."
        />
      </Card>

      <BottomSheet
        open={sheet}
        onClose={() => setSheet(false)}
        title="Upper A: costas, ombro e bíceps"
      >
        <p className="text-mute">Costas · Ombros · Bíceps · 6 exercícios</p>
        <Button variant="primary" block onClick={() => setSheet(false)}>
          <Icon name="play" size={20} /> Ver ficha
        </Button>
      </BottomSheet>

      <RestTimer
        rest={rest}
        onAdd15={() => rest && setRest({ ...rest, endsAt: rest.endsAt + 15_000 })}
        onDismiss={() => setRest(null)}
      />
      <Fab label="Ações rápidas" onClick={() => setSheet(true)} />
      <FloatingBottomNav active="/treinos" />
    </div>
  );
}

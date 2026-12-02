"use client";
// Perfil: foto, números, calendário do mês, ficha do programa e configurações (sair, zerar).
// Porte de Perfil(), settingsSheet(), editProf() e do fluxo "Zerar programa" do legado.
import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { BottomSheet } from "@/components/BottomSheet";
import { toast } from "@/components/Toast";
import { Icon } from "@/components/ui/Icon";
import { Button, Card, Fold, cx } from "@/components/ui/primitives";
import { addDays, isoOf, parseISO } from "@/domain/dates";
import { DOW, MONTHS, fmt, kg, nf } from "@/domain/format";
import { BLOCK_DAYS, codeAt } from "@/domain/program/calendar";
import { sortScans } from "@/domain/bodyScan";
import { doneList } from "@/domain/training";
import { uploadAvatar, useAvatarUrl } from "@/lib/session/avatar";
import { supabaseBrowser } from "@/lib/supabase/client";
import { getTheme, setTheme, type Theme } from "@/lib/theme";
import { deleteAccount, type FormState } from "../../(auth)/actions";
import { clearDevice } from "@/offline/device";
import { signOutSafely } from "@/offline/signOut";
import { forgetLogsCopy, resetLogs } from "@/store/logs";
import { useTraining, type Training } from "@/store/useTraining";

export default function Perfil() {
  const t = useTraining();
  if (!t)
    return (
      <div className="grid gap-6 pt-4" aria-busy="true" aria-label="Carregando">
        <div className="h-16 rounded-2xl bg-card" />
        <div className="h-28 rounded-2xl bg-card" />
        <div className="h-80 rounded-card bg-card" />
      </div>
    );
  return <PerfilView t={t} />;
}

type Sheet = null | "edit" | "settings" | "reset" | "delete";

function PerfilView({ t }: { t: Training }) {
  const { program, logs, profile, today } = t;
  const [sheet, setSheet] = useState<Sheet>(null);
  const [mOff, setMOff] = useState(0);
  const done = doneList(program, logs.sessions);
  const prs = Object.keys(logs.prs).length;
  const close = () => setSheet(null);

  const weights = {
    [program.athlete.startWeightDate]: program.athlete.startWeight,
    ...logs.weights,
  };
  const lastW = Object.entries(weights)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .pop()![1];

  async function share() {
    const txt = `${profile.name} · ${program.name}: ${done.length} ${done.length === 1 ? "treino concluído" : "treinos concluídos"}, ofensiva de ${t.streak}, peso ${kg(lastW)}.`;
    try {
      if (navigator.share) await navigator.share({ text: txt });
      else {
        await navigator.clipboard.writeText(txt);
        toast("Resumo copiado. É só colar.");
      }
    } catch {
      // compartilhamento cancelado
    }
  }

  return (
    <div className="grid gap-6">
      <AppHeader
        title="Perfil"
        streak={t.streak}
        action={
          <button
            onClick={() => setSheet("settings")}
            aria-label="Configurações"
            className="press grid size-11 place-items-center rounded-full"
          >
            <Icon name="gear" />
          </button>
        }
      />

      <section className="grid grid-cols-[1fr_auto] items-center gap-4">
        <div className="grid gap-1">
          <h2 className="text-[28px] leading-tight">{profile.name}</h2>
          <span className="font-semibold text-ink-2">@{profile.username}</span>
          <dl className="mt-3 flex gap-6">
            {(
              [
                [done.length, done.length === 1 ? "treino" : "treinos"],
                [prs, prs === 1 ? "recorde" : "recordes"],
                [t.streak, "ofensiva"],
              ] as const
            ).map(([n, label]) => (
              <div key={label} className="grid">
                <dt className="text-[13px] font-semibold text-mute">{label}</dt>
                <dd className="order-first text-[22px] leading-tight font-extrabold tabular-nums">
                  {n}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <Avatar t={t} />
      </section>

      <div className="grid grid-cols-[1fr_1fr_52px] gap-2">
        <Button onClick={() => setSheet("edit")} className="px-3 whitespace-nowrap">
          Editar perfil
        </Button>
        <Link
          href="/progresso"
          className="press inline-flex min-h-12 items-center justify-center rounded-2xl border border-line-2 bg-card-2 px-3 font-bold whitespace-nowrap"
        >
          Ver progresso
        </Link>
        <Button onClick={share} aria-label="Compartilhar resumo" className="px-0">
          <Icon name="share" size={20} />
        </Button>
      </div>

      <ScanCard t={t} />

      <Month t={t} off={mOff} setOff={setMOff} doneDates={new Set(done.map((x) => x.d))} />

      <Card>
        <h2 className="text-xl">{program.name}</h2>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          {(
            [
              ["Objetivo", program.athlete.goal],
              ["Nível", program.athlete.level],
              ["Equipamento", program.athlete.equipment],
              ["Divisão", program.athlete.split],
              ["Dias", program.athlete.days],
              ["Sessão", `${program.athlete.sessionMin} min`],
              ["Peso", kg(lastW)],
              ["Bloco", `${fmt(t.start)} a ${fmt(t.dateOf(BLOCK_DAYS - 1))}`],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="grid content-start gap-0.5">
              <dt className="text-[13px] font-semibold text-mute">{k}</dt>
              <dd className="text-[15px] font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        {program.athlete.accommodations.length ? (
          <ul className="grid gap-1.5 text-sm text-ink-2">
            {program.athlete.accommodations.map((x) => (
              <li
                key={x}
                className="relative pl-4 before:absolute before:top-[0.6em] before:left-0 before:size-1.5 before:rounded-full before:bg-dim"
              >
                {x}
              </li>
            ))}
          </ul>
        ) : null}
      </Card>

      <BottomSheet open={sheet === "edit"} onClose={close} title="Editar perfil">
        {sheet === "edit" ? <EditProfile t={t} onDone={close} /> : null}
      </BottomSheet>
      <BottomSheet open={sheet === "settings"} onClose={close} title="Configurações">
        {sheet === "settings" ? (
          <Settings t={t} onReset={() => setSheet("reset")} onDelete={() => setSheet("delete")} />
        ) : null}
      </BottomSheet>
      <BottomSheet open={sheet === "reset"} onClose={close} title="Zerar o programa?">
        {sheet === "reset" ? <ResetFlow t={t} today={today} onCancel={close} /> : null}
      </BottomSheet>
      <BottomSheet open={sheet === "delete"} onClose={close} title="Excluir minha conta?">
        {sheet === "delete" ? <DeleteAccount onCancel={close} /> : null}
      </BottomSheet>
    </div>
  );
}

function Avatar({ t }: { t: Training }) {
  const { profile } = t;
  const url = useAvatarUrl(profile.avatar_path);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const initials = profile.name
    .split(" ")
    .filter(Boolean)
    .map((x) => x[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const path = await uploadAvatar(profile.id, file, profile.avatar_path);
      t.patchProfile({ avatar_path: path });
      toast("Foto atualizada.");
    } catch {
      toast("Não consegui enviar essa imagem. Tente uma foto JPG ou PNG.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="relative size-[88px]">
      <div className="grid size-full place-items-center overflow-hidden rounded-full border border-line-2 bg-card-3 text-[28px] font-black text-ink-2">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- link assinado e temporário
          <img src={url} alt="Foto de perfil" className="size-full object-cover" />
        ) : (
          initials
        )}
      </div>
      <button
        onClick={() => input.current?.click()}
        disabled={busy}
        aria-label="Trocar foto"
        className="press absolute -right-1 -bottom-1 grid size-11 place-items-center rounded-full border-4 border-bg bg-ink text-bg disabled:opacity-60"
      >
        <Icon name="cam" size={18} />
      </button>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => pick(e.target.files?.[0])}
      />
    </div>
  );
}

function Month({
  t,
  off,
  setOff,
  doneDates,
}: {
  t: Training;
  off: number;
  setOff: (n: number) => void;
  doneDates: Set<string>;
}) {
  const base = parseISO(t.today);
  base.setDate(1);
  base.setMonth(base.getMonth() + off);
  const y = base.getFullYear(),
    m = base.getMonth();
  const first = isoOf(base);
  const days = new Date(y, m + 1, 0).getDate();
  const lead = base.getDay();
  const month = MONTHS[m];

  return (
    <section className="grid gap-3" aria-label="Calendário do mês">
      <div className="grid grid-cols-[44px_1fr_44px] items-center text-center">
        <button
          className="press grid size-11 place-items-center rounded-full text-ink-2"
          onClick={() => setOff(off - 1)}
          aria-label="Mês anterior"
        >
          <Icon name="left" />
        </button>
        <b className="text-xl">
          {month[0].toUpperCase() + month.slice(1)} de {y}
        </b>
        <button
          className="press grid size-11 place-items-center rounded-full text-ink-2"
          onClick={() => setOff(off + 1)}
          aria-label="Próximo mês"
        >
          <Icon name="right" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {DOW.map((d) => (
          <span key={d} className="text-xs font-semibold text-mute">
            {d}
          </span>
        ))}
        {Array.from({ length: lead }, (_, n) => (
          <span key={`x${n}`} />
        ))}
        {Array.from({ length: days }, (_, n) => {
          const d = addDays(first, n);
          const isDone = doneDates.has(d);
          const sched = !!codeAt(t.program, t.idxOf(d));
          const isToday = d === t.today;
          return (
            <span
              key={d}
              aria-label={`${fmt(d)}${isDone ? ", treino feito" : sched ? ", treino programado" : ""}`}
              className="grid h-11 place-items-center"
            >
              <span
                className={cx(
                  "relative grid size-9 place-items-center rounded-full text-[15px] font-bold tabular-nums",
                  isDone ? "bg-acc text-white" : sched ? "text-ink" : "text-dim",
                  isToday && !isDone && "ring-1 ring-ink-2",
                )}
              >
                {n + 1}
                {sched && !isDone ? (
                  <i className="absolute bottom-0.5 size-1 rounded-full bg-ink-2" />
                ) : null}
              </span>
            </span>
          );
        })}
      </div>
    </section>
  );
}

const inputCls =
  "h-[52px] w-full rounded-[14px] border border-line-2 bg-card px-4 text-base text-ink outline-none focus:border-acc";

function EditProfile({ t, onDone }: { t: Training; onDone: () => void }) {
  const [name, setName] = useState(t.profile.name);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="grid gap-3.5"
      onSubmit={async (e) => {
        e.preventDefault();
        const v = name.trim().replace(/\s+/g, " ");
        if (!v) return;
        setBusy(true);
        const { error } = await supabaseBrowser()
          .from("profiles")
          .update({ name: v })
          .eq("id", t.profile.id);
        setBusy(false);
        if (error) return toast("Não deu para salvar. Confira a conexão.");
        t.patchProfile({ name: v });
        onDone();
        toast("Perfil atualizado.");
      }}
    >
      <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
        Nome
        <input
          className={inputCls}
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          required
          autoFocus
        />
      </label>
      <p className="text-[13px] text-mute">
        O usuário @{t.profile.username} é o seu login e não muda.
      </p>
      <Button type="submit" variant="primary" block disabled={busy}>
        Salvar
      </Button>
    </form>
  );
}

const SYNC = {
  synced: "Salvo na sua conta: abre igual em qualquer aparelho",
  saving: "Salvando na sua conta…",
  local: "Sem conexão agora. Fica neste aparelho e sobe quando a internet voltar",
} as const;

function Settings({
  t,
  onReset,
  onDelete,
}: {
  t: Training;
  onReset: () => void;
  onDelete: () => void;
}) {
  const rows = [
    { icon: "drop" as const, title: "Armazenamento", sub: SYNC[t.logs.sync] },
    {
      icon: "timer" as const,
      title: "Bloco",
      sub: `${fmt(t.start)} a ${fmt(t.dateOf(BLOCK_DAYS - 1))} · ${t.program.athlete.split}`,
    },
  ];
  return (
    <div className="grid gap-3">
      {rows.map((r) => (
        <div
          key={r.title}
          className="grid grid-cols-[24px_1fr] items-start gap-3 border-b border-line py-3"
        >
          <Icon name={r.icon} size={20} className="mt-0.5 text-ink-2" />
          <span>
            <b className="font-bold">{r.title}</b>
            <small className="block text-[13px] text-mute">{r.sub}</small>
          </span>
        </div>
      ))}
      <Appearance />
      <Fold title="O que é RPE">
        <p className="text-mute">{t.program.rpeExplain}</p>
      </Fold>
      <form action={signOutSafely}>
        <Button type="submit" block>
          Sair da conta
        </Button>
      </form>
      <Button block variant="danger" onClick={onReset}>
        Zerar programa
      </Button>
      <Button block variant="danger" onClick={onDelete}>
        Excluir minha conta
      </Button>
    </div>
  );
}

/** Exclusão definitiva da conta (LGPD): apaga tudo no servidor e neste aparelho. */
function DeleteAccount({ onCancel }: { onCancel: () => void }) {
  const [state, action, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    if (
      String(fd.get("confirm") ?? "")
        .trim()
        .toUpperCase() === "EXCLUIR"
    ) {
      // A conta vai sumir: nada do que está no aparelho precisa subir.
      resetLogs();
      await clearDevice();
    }
    return deleteAccount(prev, fd);
  }, undefined);
  return (
    <form action={action} className="grid gap-3.5">
      <p className="text-mute">
        Apaga a conta e tudo o que é dela: treinos, cargas, peso, bioimpedância, refeições, fotos,
        recordes e check-ins. É imediato e não dá para desfazer.
      </p>
      <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
        Para confirmar, digite EXCLUIR
        <input
          name="confirm"
          autoCapitalize="characters"
          autoComplete="off"
          className={inputCls}
          required
        />
      </label>
      {state?.error ? <p className="text-sm text-warn">{state.error}</p> : null}
      <div className="grid grid-cols-2 gap-2.5">
        <Button onClick={onCancel} disabled={pending}>
          Cancelar
        </Button>
        <Button type="submit" variant="danger" disabled={pending}>
          {pending ? "Excluindo…" : "Excluir"}
        </Button>
      </div>
    </form>
  );
}

/** Escuro, claro ou automático (segue o sistema). Vale só para este aparelho. */
function Appearance() {
  const [theme, set] = useState<Theme>(getTheme);
  const opts: [Theme, string][] = [
    ["dark", "Escuro"],
    ["light", "Claro"],
    ["auto", "Automático"],
  ];
  return (
    <div className="grid gap-2 border-b border-line py-3">
      <b className="font-bold">Aparência</b>
      <div className="grid grid-cols-3 gap-1 rounded-full border border-line p-1" role="group">
        {opts.map(([v, label]) => (
          <button
            key={v}
            aria-pressed={theme === v}
            onClick={() => {
              set(v);
              setTheme(v);
            }}
            className={cx(
              "press h-10 rounded-full text-[15px] font-bold",
              theme === v ? "bg-card-3 text-ink" : "text-ink-2",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <small className="text-[13px] text-mute">Automático segue o modo do celular.</small>
    </div>
  );
}

/** Próxima segunda-feira depois de hoje (o bloco começa numa segunda). */
function nextMonday(today: string) {
  const dow = parseISO(today).getDay();
  return addDays(today, (8 - dow) % 7 || 7);
}

function ResetFlow({ t, today, onCancel }: { t: Training; today: string; onCancel: () => void }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [start, setStart] = useState(nextMonday(today));
  const [busy, setBusy] = useState(false);

  if (step === 1)
    return (
      <div className="grid gap-3.5">
        <p className="text-mute">
          Apaga treinos marcados, cargas, peso, refeições, água, passos, recordes, vitórias e
          check-ins. O programa continua o mesmo.
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          <Button onClick={onCancel}>Cancelar</Button>
          <Button variant="primary" onClick={() => setStep(2)}>
            Continuar
          </Button>
        </div>
      </div>
    );

  return (
    <form
      className="grid gap-3.5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const { error } = await supabaseBrowser().rpc("reset_program", {
          p_program: t.programId,
          p_start: start,
        });
        if (error) {
          setBusy(false);
          return toast("Não deu para zerar agora. Confira a conexão e tente de novo.");
        }
        // Esquece a cópia do aparelho e recarrega: todas as telas leem o estado novo do banco.
        await forgetLogsCopy(t.profile.id);
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- recarga completa de propósito
        window.location.assign("/");
      }}
    >
      <p className="font-semibold">Não dá para desfazer.</p>
      <p className="text-mute">
        O mesmo bloco recomeça do zero na data abaixo, de preferência uma segunda-feira.
      </p>
      <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
        Nova data de início
        <input
          type="date"
          className={inputCls}
          value={start}
          min={addDays(today, -6)}
          onChange={(e) => setStart(e.target.value)}
          required
        />
      </label>
      <div className="grid grid-cols-2 gap-2.5">
        <Button onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" disabled={busy || !start}>
          Apagar tudo
        </Button>
      </div>
    </form>
  );
}

/** Atalho para a composição corporal, com o resumo da última medição. */
function ScanCard({ t }: { t: Training }) {
  const last = sortScans(Object.values(t.logs.scans)).at(-1);
  return (
    <Link
      href="/corpo"
      className="press grid grid-cols-[1fr_auto] items-center gap-3 rounded-card border border-line bg-card px-5 py-4"
    >
      <span className="grid gap-0.5">
        <b className="text-[17px]">Composição corporal</b>
        <small className="text-sm text-mute tabular-nums">
          {last
            ? [
                last.fat != null ? `gordura ${nf(last.fat, 1)} kg` : null,
                last.muscle != null ? `músculo ${nf(last.muscle, 1)} kg` : null,
                fmt(last.date),
              ]
                .filter(Boolean)
                .join(" · ")
            : "Bioimpedância: nenhuma medição ainda"}
        </small>
      </span>
      <Icon name="right" size={20} className="text-mute" />
    </Link>
  );
}

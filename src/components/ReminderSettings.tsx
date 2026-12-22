"use client";
// Perfil → Configurações → lembrete de treino. O aviso chega pelo navegador, mesmo com o app
// fechado; no iPhone, só com o Brasa instalado na Tela de Início.
import { useEffect, useState } from "react";
import type { Program } from "@/domain/program/schema";
import { sendTestReminder } from "@/lib/reminderActions";
import { toast } from "@/components/Toast";
import { Button, CheckRow, cx } from "@/components/ui/primitives";
import {
  disableReminder,
  enableReminder,
  loadSettings,
  pushSupport,
  reminderConfigured,
  updateReminder,
  type DeviceSettings,
} from "@/lib/pushClient";

const DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const fail = () => toast("Não deu certo. Confira a conexão e tente de novo.");

/** `bare`: dentro de uma folha que já tem o título. */
export function ReminderSettings({
  program,
  bare,
}: {
  program: Pick<Program, "weekPattern">;
  bare?: boolean;
}) {
  // Dias de treino da ficha (0 = domingo), usados ao ligar pela primeira vez.
  const suggested = program.weekPattern.flatMap((c, n) => (c ? [(n + 1) % 7] : []));
  // Só monta com as Configurações abertas, sempre no navegador: dá para ler o aparelho já aqui.
  const [view, setView] = useState<"install" | "unsupported" | "denied" | "ready">(() => {
    const support = pushSupport();
    if (support !== "ok") return support;
    return Notification.permission === "denied" ? "denied" : "ready";
  });
  const [s, setS] = useState<DeviceSettings | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (view !== "ready") return;
    loadSettings()
      .then(setS)
      .catch(() => {});
  }, [view]);

  if (!reminderConfigured()) return null;

  const on = !!s?.enabled;
  async function toggle() {
    setBusy(true);
    try {
      if (on) {
        await disableReminder();
        setS(null);
      } else {
        const next = {
          time: "18:00",
          days: suggested.length ? suggested : [1, 2, 3, 4, 5],
          enabled: true,
        };
        if (await enableReminder(next)) setS(next);
        else setView("denied");
      }
    } catch {
      fail();
    }
    setBusy(false);
  }
  async function change(patch: Partial<DeviceSettings>) {
    if (!s) return;
    const next = { ...s, ...patch };
    if (!next.days.length || !/^\d{2}:\d{2}$/.test(next.time)) return;
    setS(next);
    try {
      await updateReminder(next);
    } catch {
      fail();
    }
  }
  async function test() {
    setBusy(true);
    const r = await sendTestReminder().catch(() => ({ sent: 0, error: "Sem conexão." }));
    toast(r.error ?? "Aviso enviado. Deve chegar em instantes.");
    setBusy(false);
  }

  return (
    <div className={cx("grid gap-2", !bare && "border-b border-line py-3")}>
      {bare ? null : <b className="font-bold">Lembrete de treino</b>}
      {view === "install" ? (
        <small className="text-sm text-mute">
          No iPhone, o aviso só funciona com o Brasa na Tela de Início: toque em Compartilhar,
          depois em Adicionar à Tela de Início, e abra o app por lá.
        </small>
      ) : view === "unsupported" ? (
        <small className="text-sm text-mute">Este navegador não recebe avisos do Brasa.</small>
      ) : view === "denied" ? (
        <small className="text-sm text-mute">
          Os avisos estão bloqueados para o Brasa. Libere nas configurações do aparelho e volte
          aqui.
        </small>
      ) : (
        <>
          <CheckRow
            checked={on}
            disabled={busy}
            onToggle={toggle}
            label="Lembrar de treinar"
            sub="Só avisa se você ainda não treinou no dia"
          />
          {on && s ? (
            <div className="grid gap-3 pb-1">
              <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
                Horário
                <input
                  type="time"
                  value={s.time}
                  onChange={(e) => change({ time: e.target.value })}
                  className="h-[52px] w-full rounded-xl border border-transparent bg-card-2 px-4 text-base text-ink outline-none focus:border-acc"
                />
              </label>
              <div role="group" aria-label="Dias do lembrete" className="grid grid-cols-7 gap-1.5">
                {DAYS.map((d, n) => {
                  const sel = s.days.includes(n);
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={sel}
                      onClick={() =>
                        change({
                          days: sel ? s.days.filter((x) => x !== n) : [...s.days, n].sort(),
                        })
                      }
                      className={cx(
                        "press h-11 rounded-lg text-sm",
                        sel ? "bg-ink font-bold text-bg" : "bg-card-2 text-mute",
                      )}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
              <Button size="sm" disabled={busy} onClick={test}>
                Enviar um aviso de teste
              </Button>
              <small className="text-xs text-mute">
                O aviso sai a partir do horário e pode atrasar alguns minutos.
              </small>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

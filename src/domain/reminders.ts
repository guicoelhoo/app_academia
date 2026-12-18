// Quem recebe o lembrete de treino agora. Puro e sem banco, para testar com horários inventados.
export type Device = {
  tz: string;
  /** "HH:MM" ou "HH:MM:SS", como o Postgres devolve. */
  remind_at: string;
  /** 0 = domingo ... 6 = sábado. */
  days: number[];
  enabled: boolean;
  last_sent: string | null;
};

/** O lembrete sai a partir do horário e vale por esta janela (o agendador do GitHub pode atrasar). */
export const WINDOW_MIN = 60;

/** Data (AAAA-MM-DD), dia da semana (0 = domingo) e minutos desde meia-noite, no fuso da pessoa. */
export function localParts(now: Date, tz: string) {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, x.value]));
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    dow,
    minutes: Number(p.hour) * 60 + Number(p.minute),
  };
}

const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

/** Fuso inválido ou dados estranhos: não envia (e não derruba os outros aparelhos). */
export function isDue(d: Device, now: Date): { due: boolean; date: string } | null {
  try {
    const l = localParts(now, d.tz);
    if (!d.enabled || !d.days.includes(l.dow) || d.last_sent === l.date)
      return { due: false, date: l.date };
    const at = toMinutes(d.remind_at);
    return { due: l.minutes >= at && l.minutes < at + WINDOW_MIN, date: l.date };
  } catch {
    return null;
  }
}

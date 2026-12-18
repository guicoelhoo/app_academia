import { describe, expect, it } from "vitest";
import { isDue, localParts, type Device } from "./reminders";

// 2026-12-18 é sexta. Em Brasília (UTC−3), 21:10 UTC é 18:10.
const base: Device = {
  tz: "America/Sao_Paulo",
  remind_at: "18:00:00",
  days: [1, 2, 3, 4, 5],
  enabled: true,
  last_sent: null,
};
const at = (iso: string) => new Date(iso);

describe("lembrete de treino", () => {
  it("lê data, dia e hora no fuso da pessoa", () => {
    expect(localParts(at("2026-12-18T21:10:00Z"), "America/Sao_Paulo")).toEqual({
      date: "2026-12-18",
      dow: 5,
      minutes: 18 * 60 + 10,
    });
    // Meia-noite UTC ainda é o dia anterior em Brasília.
    expect(localParts(at("2026-12-19T01:30:00Z"), "America/Sao_Paulo").date).toBe("2026-12-18");
    expect(localParts(at("2026-12-19T01:30:00Z"), "Asia/Tokyo").dow).toBe(6);
  });

  it("sai a partir do horário e vale por uma hora", () => {
    expect(isDue(base, at("2026-12-18T20:59:00Z"))?.due).toBe(false); // 17:59
    expect(isDue(base, at("2026-12-18T21:00:00Z"))?.due).toBe(true); // 18:00
    expect(isDue(base, at("2026-12-18T21:59:00Z"))?.due).toBe(true); // 18:59 (agendador atrasou)
    expect(isDue(base, at("2026-12-18T22:00:00Z"))?.due).toBe(false); // 19:00, perdeu a janela
  });

  it("não repete no mesmo dia, respeita os dias e o desligado", () => {
    const now = at("2026-12-18T21:10:00Z");
    expect(isDue({ ...base, last_sent: "2026-12-18" }, now)?.due).toBe(false);
    expect(isDue({ ...base, last_sent: "2026-12-17" }, now)?.due).toBe(true);
    expect(isDue({ ...base, days: [1, 2, 3, 4] }, now)?.due).toBe(false); // sexta fora
    expect(isDue({ ...base, enabled: false }, now)?.due).toBe(false);
  });

  it("fuso inválido não derruba ninguém", () => {
    expect(isDue({ ...base, tz: "Marte/Olimpo" }, at("2026-12-18T21:10:00Z"))).toBeNull();
  });
});

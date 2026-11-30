import { describe, expect, it } from "vitest";
import { addDays, diffDays, isoOf, parseISO } from "./dates";

describe("dates", () => {
  it("ida e volta ISO", () => {
    expect(isoOf(parseISO("2026-11-30"))).toBe("2026-11-30");
  });

  it("soma dias virando o mês e o ano", () => {
    expect(addDays("2026-11-30", 27)).toBe("2026-12-27");
    expect(addDays("2026-12-27", 9)).toBe("2027-01-05");
  });

  it("diferença em dias do início do bloco", () => {
    expect(diffDays("2026-11-30", "2026-12-06")).toBe(6);
    expect(diffDays("2026-11-30", "2026-11-29")).toBe(-1);
  });
});

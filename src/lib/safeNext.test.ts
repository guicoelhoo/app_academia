import { describe, expect, it } from "vitest";
import { safeNext } from "./safeNext";

describe("destino depois de entrar", () => {
  it("aceita caminhos do site", () => {
    expect(safeNext("/treino/3?dia=2026-12-01")).toBe("/treino/3?dia=2026-12-01");
    expect(safeNext("/redefinir-senha")).toBe("/redefinir-senha");
  });

  it("recusa outro site, de qualquer jeito escrito", () => {
    for (const v of [
      "//site-falso.com",
      "/\\site-falso.com",
      "/\\/site-falso.com",
      "https://site-falso.com",
      "/\tsite-falso.com",
      "javascript:alert(1)",
      "",
      null,
      undefined,
    ])
      expect(safeNext(v), String(v)).toBe("/");
  });
});

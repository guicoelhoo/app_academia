import { describe, expect, it } from "vitest";
import { buildReport, scrub } from "./errorReport";

describe("aviso de erros", () => {
  it("não leva e-mail, id, parâmetros do endereço nem texto longo entre aspas", () => {
    const s = scrub(
      'ana@x.com 35fd9d4a-1935-429c-9f3e-5062cabc8e5c https://a.b/c?token=1 "uma nota bem comprida da pessoa"',
    );
    expect(s).toBe('<email> <id> https://a.b/c "…"');
    const r = buildReport("tela", new Error("x"), { path: "/treino/3?dia=2026-12-01#a" })!;
    expect(r.p_path).toBe("/treino/3");
    expect(r.p_message).toBe("Error: x");
  });

  it("ignora rede, extensões e o redirect do Next", () => {
    expect(buildReport("janela", new TypeError("Failed to fetch"))).toBeNull();
    expect(buildReport("janela", new TypeError("Load failed"))).toBeNull();
    expect(buildReport("janela", "Script error.")).toBeNull();
    expect(buildReport("servidor", { message: "x", digest: "NEXT_REDIRECT;/" })).toBeNull();
    const ext = new Error("x");
    ext.stack = "at chrome-extension://abc/x.js";
    expect(buildReport("janela", ext)).toBeNull();
  });

  it("aceita qualquer coisa lançada e corta o tamanho", () => {
    expect(buildReport("promessa", undefined)!.p_message).toBe("undefined");
    expect(buildReport("promessa", "a".repeat(900))!.p_message).toHaveLength(300);
  });
});

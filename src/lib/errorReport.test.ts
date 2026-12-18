import { describe, expect, it } from "vitest";
import { buildReport, outline, scrub } from "./errorReport";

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

  it("página que não bateu leva o tipo e o desenho; os outros erros, não", () => {
    const page = () => "antes: body(div)";
    const e = new Error(
      "Minified React error #418; visit https://react.dev/errors/418?args[]=HTML&args[]= for",
    );
    const r = buildReport("janela", e, { page })!;
    expect(r.p_message).toMatch(/#418.*\[HTML\]$/);
    expect(r.p_stack).toMatch(/^antes: body\(div\)\n/);
    expect(buildReport("janela", new Error("x"), { page })!.p_stack).not.toContain("antes:");
  });

  it("o desenho tem só nomes de elementos, com os repetidos somados", () => {
    const el = (tagName: string, ...children: never[]) => ({ tagName, children }) as never;
    expect(outline(el("BODY", el("DIV", el("P"), el("P")), el("NAV")))).toBe("body(div(p*2) nav)");
    expect(outline(el("DIV", el("DIV", el("P"))), 1)).toBe("div(div(…))");
  });

  it("aceita qualquer coisa lançada e corta o tamanho", () => {
    expect(buildReport("promessa", undefined)!.p_message).toBe("undefined");
    expect(buildReport("promessa", "a".repeat(900))!.p_message).toHaveLength(300);
  });
});

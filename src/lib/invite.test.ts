import { describe, expect, it } from "vitest";
import { inviteCode, inviteFromPath, invitePath } from "./invite";

const code = "0123456789abcdef0123456789abcdef";

describe("código do convite", () => {
  it("aceita só o formato do banco", () => {
    expect(inviteCode(code)).toBe(code);
    for (const v of [null, undefined, "", "guilherme", code.toUpperCase(), code + "0", [code]])
      expect(inviteCode(v)).toBeNull();
  });
  it("vai e volta pelo caminho; outro caminho não vira convite", () => {
    expect(inviteFromPath(invitePath(code))).toBe(code);
    for (const v of ["/", `/amigos/${code}`, `/convite/${code}/x`, `/convite/${code}?a=1`, null])
      expect(inviteFromPath(v)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { colName, crc32, serial, xlsxFiles, zip } from "@/lib/xlsx";
import { addDays } from "./dates";
import { exportSheets, type ExportInput } from "./exportData";
import { withSubstitute } from "./substitutes";
import { fullSession, program, START } from "./test-fixtures";

const d = (i: number) => addDays(START, i);
const empty: ExportInput = {
  blocks: [],
  program,
  weights: {},
  scans: [],
  prs: {},
  meals: {},
  daily: {},
  checkins: [],
  wins: [],
};
const sheet = (x: Partial<ExportInput>, name: string) =>
  exportSheets({ ...empty, ...x }).find((s) => s.name === name)!;

describe("abas da exportação", () => {
  it("treinos e cargas, com o substituto no lugar do original", () => {
    const s = fullSession(5, { kg: "60", doneOn: d(5), feel: "right" });
    s.weights = { ...withSubstitute(s.weights, "ub1", "supino-reto-halter") };
    s.weights["@supino-reto-halter#ub1-1"] = "27,5";
    const x = { blocks: [{ program, start: START, sessions: { 5: s, 6: fullSession(6) } }] };
    const w = sheet(x, "Treinos");
    expect(w.rows).toHaveLength(1); // o não concluído fica de fora
    expect(w.rows[0].slice(0, 4)).toEqual([{ date: d(5) }, "Upper B", { date: START }, 1]);
    const c = sheet(x, "Cargas").rows;
    expect(c[0][2]).toBe("Supino reto com halteres");
    expect(c[0][8]).toBe(27.5);
    expect(c.some((r) => r[8] === 60)).toBe(true);
    for (const t of exportSheets({ ...empty, ...x }))
      for (const r of t.rows) expect(r.length, t.name).toBe(t.head.length);
  });

  it("abas vazias não aparecem; sem nada, sobra uma", () => {
    expect(exportSheets(empty).map((s) => s.name)).toEqual(["Treinos"]);
    const names = exportSheets({
      ...empty,
      weights: { [d(1)]: 80.4 },
      scans: [{ date: d(2), weight: 81.05, segments: { muscle: { la: 3 } } }],
      prs: { bench: { w: 70, d: d(5) } },
      daily: { [d(3)]: { steps: 8000 }, [d(4)]: {} },
      meals: { [d(3)]: { planned: {}, extra: [{ n: "x", kcal: 200, p: 10, c: 20, g: 5 }] } },
    });
    expect(names.map((s) => s.name)).toEqual(["Peso", "Bioimpedância", "Recordes", "Diário"]);
    for (const t of names) for (const r of t.rows) expect(r.length, t.name).toBe(t.head.length);
    expect(names[3].rows).toEqual([
      [{ date: d(3) }, 200, 10, 20, 5, undefined, 8000, "", undefined],
    ]);
  });
});

describe("arquivo xlsx", () => {
  it("colunas, datas e CRC", () => {
    expect([0, 25, 26, 51, 52, 701, 702].map(colName)).toEqual([
      "A",
      "Z",
      "AA",
      "AZ",
      "BA",
      "ZZ",
      "AAA",
    ]);
    expect(serial("2026-12-17")).toBe(46373);
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  it("texto perigoso vira texto: sem fórmula, sem XML quebrado", () => {
    const f = xlsxFiles([
      { name: "A/B: <1>", head: ["x"], rows: [["=SOMA(1;2)"], ['<b>&\u0007"ç'], [null], [1.5]] },
    ]);
    const xml = f["xl/worksheets/sheet1.xml"];
    expect(xml).not.toContain("<f>");
    expect(xml).toContain(">=SOMA(1;2)</t>");
    expect(xml).toContain("&lt;b&gt;&amp;&quot;ç");
    expect(xml).toContain("<v>1.5</v>");
    expect(f["xl/workbook.xml"]).toContain('name="A B  &lt;1&gt;"');
  });

  it("zip tem um registro por arquivo e termina certo", () => {
    const z = zip({ "a.txt": "oi", "b/ç.txt": "olá" });
    const v = new DataView(z.buffer);
    expect(v.getUint32(0, true)).toBe(0x04034b50);
    expect(v.getUint32(z.length - 22, true)).toBe(0x06054b50);
    expect(v.getUint16(z.length - 12, true)).toBe(2);
    expect(v.getUint32(v.getUint32(z.length - 6, true), true)).toBe(0x02014b50);
  });
});

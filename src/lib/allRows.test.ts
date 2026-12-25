import { describe, expect, it } from "vitest";
import { allRows, PAGE } from "./allRows";

const table = (n: number) => {
  const rows = Array.from({ length: n }, (_, i) => i);
  const asked: number[] = [];
  const page = async (from: number, to: number) => {
    asked.push(from);
    return { data: rows.slice(from, to + 1), error: null };
  };
  return { rows, asked, page };
};

describe("ler a tabela inteira", () => {
  it("passa de 1.000 linhas, sem repetir nem faltar", async () => {
    const t = table(2 * PAGE + 7);
    expect(await allRows(t.page)).toEqual(t.rows);
    expect(t.asked).toEqual([0, PAGE, 2 * PAGE]);
  });
  it("uma leitura só quando cabe numa página, e para quando ela vem cheia", async () => {
    const small = table(3);
    expect(await allRows(small.page)).toHaveLength(3);
    expect(small.asked).toEqual([0]);
    expect(await allRows(table(PAGE).page)).toHaveLength(PAGE);
  });
  it("erro no meio não devolve uma lista pela metade", async () => {
    const t = table(PAGE + 1);
    const page = async (from: number, to: number) =>
      from ? { data: null, error: new Error("sem rede") } : t.page(from, to);
    await expect(allRows(page)).rejects.toThrow("sem rede");
  });
});

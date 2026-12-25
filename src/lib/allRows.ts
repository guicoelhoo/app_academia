// O Supabase devolve no máximo 1.000 linhas por leitura e corta o resto sem avisar.
export const PAGE = 1000;

/**
 * Lê uma tabela inteira, página por página. A consulta precisa de uma ordem fixa, sem empates, para
 * nenhuma linha se repetir ou faltar entre as páginas. Qualquer erro interrompe a leitura toda.
 */
export async function allRows<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const { data, error } = await page(out.length, out.length + PAGE - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE) return out;
  }
}

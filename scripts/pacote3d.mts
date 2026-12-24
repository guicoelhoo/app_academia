// O formato dos arquivos de public/exercicios/3d, lido por src/player3d/asset.ts:
//   "TTF1" | uint32 com o começo dos dados | cabeçalho JSON | dados
export type Layout = Record<string, [number, number]>;
export type Json = Record<string, unknown> & { layout: Layout };

/** Monta um arquivo com os trechos pedidos, cada um alinhado em 4 bytes. */
export function pack(header: Json, payload: Buffer, keys: string[]): Buffer {
  const layout: Layout = {};
  const chunks: Buffer[] = [];
  let at = 0;
  for (const key of keys) {
    const [offset, bytes] = header.layout[key];
    layout[key] = [at, bytes];
    const pad = (4 - (bytes % 4)) % 4;
    chunks.push(payload.subarray(offset, offset + bytes), Buffer.alloc(pad));
    at += bytes + pad;
  }
  const json = Buffer.from(JSON.stringify({ ...header, layout }));
  const start = Math.ceil((8 + json.length) / 16) * 16;
  const head = Buffer.alloc(start, " ");
  head.write("TTF1");
  head.writeUInt32LE(start, 4);
  json.copy(head, 8);
  return Buffer.concat([head, ...chunks]);
}

// Gerador mínimo de planilha .xlsx (zip sem compressão + XML), sem biblioteca: só o que a exportação
// usa. Texto vai sempre como texto, nunca como fórmula, então uma nota começando com "=" é segura.

/** { date } vira data de verdade na planilha (ISO, AAAA-MM-DD). */
export type Cell = string | number | null | undefined | { date: string };
export type Sheet = { name: string; head: string[]; rows: Cell[][]; widths?: number[] };

const enc = new TextEncoder();
const esc = (s: string) =>
  s
    // Caracteres de controle não existem em XML 1.0 e fariam o Excel recusar o arquivo.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** 0 → A, 25 → Z, 26 → AA. */
export function colName(n: number): string {
  let s = "";
  for (n++; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}
/** Número de série do Excel: dias desde 30/12/1899. */
export const serial = (iso: string) =>
  Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86_400_000);

const text = (ref: string, s: string, style: number) =>
  `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${esc(s)}</t></is></c>`;

function cell(ref: string, v: Cell) {
  if (v == null || v === "") return "";
  if (typeof v === "number") return Number.isFinite(v) ? `<c r="${ref}"><v>${v}</v></c>` : "";
  if (typeof v === "object") {
    const n = serial(v.date);
    return Number.isFinite(n) ? `<c r="${ref}" s="2"><v>${n}</v></c>` : text(ref, v.date, 0);
  }
  return text(ref, v.slice(0, 32_000), 0);
}

function sheetXml({ head, rows, widths }: Sheet) {
  const line = (n: number, cells: string) => `<row r="${n}">${cells}</row>`;
  const cols = head
    .map(
      (h, i) =>
        `<col min="${i + 1}" max="${i + 1}" width="${widths?.[i] ?? Math.max(11, h.length + 3)}" customWidth="1"/>`,
    )
    .join("");
  const body = [
    line(1, head.map((h, i) => text(`${colName(i)}1`, h, 1)).join("")),
    ...rows.map((r, n) => line(n + 2, r.map((v, i) => cell(`${colName(i)}${n + 2}`, v)).join(""))),
  ].join("");
  return `${XML}<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${body}</sheetData><autoFilter ref="A1:${colName(head.length - 1)}${rows.length + 1}"/></worksheet>`;
}

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PKG = "http://schemas.openxmlformats.org/package/2006";
const CT = "application/vnd.openxmlformats-officedocument.spreadsheetml";

export function xlsxFiles(sheets: Sheet[]): Record<string, string> {
  const ids = sheets.map((_, i) => i + 1);
  return {
    "[Content_Types].xml": `${XML}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${CT}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${CT}.styles+xml"/>${ids.map((i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="${CT}.worksheet+xml"/>`).join("")}</Types>`,
    "_rels/.rels": `${XML}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${XML}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name.replace(/[\\/?*[\]:]/g, " ").slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${XML}<Relationships xmlns="${PKG}/relationships">${ids.map((i) => `<Relationship Id="rId${i}" Type="${REL}/worksheet" Target="worksheets/sheet${i}.xml"/>`).join("")}<Relationship Id="rId${ids.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    // Estilos: 0 normal, 1 cabeçalho em negrito, 2 data dd/mm/aaaa.
    "xl/styles.xml": `${XML}<styleSheet xmlns="${NS}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" applyFont="1"/><xf numFmtId="164" applyNumberFormat="1"/></cellXfs></styleSheet>`,
    ...Object.fromEntries(sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)])),
  };
}

// ---------- zip (só armazenar) ----------
const TABLE = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
export function crc32(b: Uint8Array) {
  let c = 0xffffffff;
  for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function zip(files: Record<string, string>): Uint8Array<ArrayBuffer> {
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let at = 0;
  const bytes = (...fields: [value: number, size: 2 | 4][]) => {
    const v = new DataView(new ArrayBuffer(fields.reduce((a, [, n]) => a + n, 0)));
    let o = 0;
    for (const [x, n] of fields) {
      if (n === 2) v.setUint16(o, x, true);
      else v.setUint32(o, x, true);
      o += n;
    }
    return new Uint8Array(v.buffer);
  };
  for (const [name, body] of Object.entries(files)) {
    const n = enc.encode(name),
      d = enc.encode(body),
      crc = crc32(d);
    // versão 2.0, nomes em UTF-8, sem compressão, data fixa (01/01/1980)
    const meta: [number, 2 | 4][] = [
      [20, 2],
      [0x0800, 2],
      [0, 2],
      [0, 2],
      [0x21, 2],
      [crc, 4],
      [d.length, 4],
      [d.length, 4],
      [n.length, 2],
      [0, 2],
    ];
    const local = bytes([0x04034b50, 4], ...meta);
    central.push(
      bytes([0x02014b50, 4], [20, 2], ...meta, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]),
      n,
    );
    parts.push(local, n, d);
    at += local.length + n.length + d.length;
  }
  const size = central.reduce((a, b) => a + b.length, 0),
    count = Object.keys(files).length;
  const end = bytes(
    [0x06054b50, 4],
    [0, 2],
    [0, 2],
    [count, 2],
    [count, 2],
    [size, 4],
    [at, 4],
    [0, 2],
  );
  const out = new Uint8Array(at + size + end.length);
  let o = 0;
  for (const p of [...parts, ...central, end]) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

export const XLSX_TYPE = `${CT}.sheet`;
export const toXlsx = (sheets: Sheet[]) => new Blob([zip(xlsxFiles(sheets))], { type: XLSX_TYPE });

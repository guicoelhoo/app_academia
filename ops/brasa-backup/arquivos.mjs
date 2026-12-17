// Baixa ou envia todos os arquivos do Supabase Storage. Uso: node arquivos.mjs baixar|enviar <pasta>
// Precisa de SUPABASE_URL e SUPABASE_SECRET_KEY. Sem dependências.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve, sep } from "node:path";

const [cmd, dir] = process.argv.slice(2);
const key = process.env.SUPABASE_SECRET_KEY;
const base = `${(process.env.SUPABASE_URL ?? "").replace(/\/+$/, "")}/storage/v1`;
if (!key || !base.startsWith("http") || !dir || !["baixar", "enviar"].includes(cmd))
  throw new Error(
    "Uso: node arquivos.mjs baixar|enviar <pasta>, com SUPABASE_URL e SUPABASE_SECRET_KEY",
  );

async function api(path, init = {}) {
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, ...init.headers },
  });
  if (!res.ok) throw new Error(`${init.method ?? "GET"} ${path.split("/")[1]}: erro ${res.status}`);
  return res;
}
const enc = (name) => name.split("/").map(encodeURIComponent).join("/");

async function list(bucket, prefix = "") {
  const out = [];
  for (let offset = 0; ; offset += 100) {
    const res = await api(`/object/list/${bucket}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prefix,
        limit: 100,
        offset,
        sortBy: { column: "name", order: "asc" },
      }),
    });
    const items = await res.json();
    for (const x of items) {
      const name = prefix ? `${prefix}/${x.name}` : x.name;
      // Pasta não tem id.
      if (x.id)
        out.push({ bucket, name, type: x.metadata?.mimetype ?? "application/octet-stream" });
      else out.push(...(await list(bucket, name)));
    }
    if (items.length < 100) return out;
  }
}

const fileOf = (x) => {
  const path = resolve(dir, x.bucket, x.name);
  if (!path.startsWith(resolve(dir) + sep)) throw new Error("Nome de arquivo inválido");
  return path;
};

if (cmd === "baixar") {
  const buckets = await (await api("/bucket")).json();
  const all = [];
  for (const b of buckets) all.push(...(await list(b.name)));
  for (const x of all) {
    const res = await api(`/object/${x.bucket}/${enc(x.name)}`);
    const path = fileOf(x);
    await mkdir(join(path, ".."), { recursive: true });
    await writeFile(path, Buffer.from(await res.arrayBuffer()));
  }
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "lista.json"), JSON.stringify(all, null, 1));
  console.log(`${all.length} arquivos baixados`);
} else {
  const all = JSON.parse(await readFile(join(dir, "lista.json"), "utf8"));
  for (const x of all)
    await api(`/object/${x.bucket}/${enc(x.name)}`, {
      method: "POST",
      headers: { "Content-Type": x.type, "x-upsert": "true" },
      body: await readFile(fileOf(x)),
    });
  console.log(`${all.length} arquivos enviados`);
}

// Lê os modelos 3D gerados por scripts/modelos3d.mts. Adaptado de talktofit-3d-exercises,
// Copyright (c) 2026 Mustafa Cihat Aykaş, licença MIT (public/exercicios/3d/LICENSE.txt).
// Todo arquivo tem o mesmo formato, comprimido com gzip:
//   "TTF1" | uint32 com o começo dos dados | cabeçalho JSON | dados
import type { Body } from "@/domain/models3d";
import { modelFile } from "@/domain/models3d";

export type Vec3 = [number, number, number];

export interface Framing {
  center: Vec3;
  from: Vec3;
  height: number;
  width: number;
}

export interface Header {
  layout: Record<string, [offset: number, bytes: number]>;
  counts: number[];
  colors: number[];
}

export interface ClipHeader extends Header {
  rig: string;
  fps: number;
  /** Quanto cada músculo trabalha, de 0 a 1, na ordem dos grupos. */
  share: number[];
  /** Nome das poses do movimento dentro de `layout`. */
  path: string;
  /** Nome da linha do tempo dentro de `layout`: onde cada quadro está no caminho, de 0 a 1. */
  time: string;
  prop?: string;
  propJoints?: string[];
  stationary?: string;
  parts?: number[][];
  shadows?: [number, number, number, number][];
  camera: Framing;
}

export interface RigHeader extends Header {
  joints: string[];
  /** Arquivo com a costura, a textura e os triângulos, comum a vários corpos. */
  mesh: string;
  /** "bind" vem em 16 bits, um eixo depois do outro: valor × escala do eixo. */
  bindScale: [number, number, number, number];
}

type Numbers = Float32Array | Int16Array | Uint16Array | Uint8Array;
type Maker<T extends Numbers> = {
  new (buffer: ArrayBuffer, offset: number, length: number): T;
  BYTES_PER_ELEMENT: number;
};

export class Asset<H extends Header = Header> {
  constructor(
    readonly header: H,
    private readonly bytes: ArrayBuffer,
    private readonly start: number,
  ) {}

  array<T extends Numbers>(key: string, Type: Maker<T>): T {
    const span = this.header.layout[key];
    if (!span) throw new Error(`Falta "${key}" no modelo`);
    const [offset, size] = span;
    const from = this.start + offset;
    if (offset < 0 || from + size > this.bytes.byteLength || size % Type.BYTES_PER_ELEMENT)
      throw new Error(`"${key}" estragado no modelo`);
    return new Type(this.bytes, from, size / Type.BYTES_PER_ELEMENT);
  }

  floats(key: string) {
    return this.array(key, Float32Array);
  }
}

export function readAsset<H extends Header>(bytes: ArrayBuffer): Asset<H> {
  const view = new DataView(bytes);
  if (bytes.byteLength < 16 || view.getUint32(0) !== 0x54544631)
    throw new Error("Não é um modelo 3D");
  const start = view.getUint32(4, true);
  if (start < 16 || start % 16 || start >= bytes.byteLength) throw new Error("Modelo 3D estragado");
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 8, start - 8))) as H;
  return new Asset(header, bytes, start);
}

async function get<H extends Header>(url: string, signal?: AbortSignal): Promise<Asset<H>> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`${res.status} em ${url}`);
  const raw = await res.arrayBuffer();
  // Se o servidor avisar "Content-Encoding: gzip", o navegador já entrega descomprimido.
  const head = new Uint8Array(raw, 0, Math.min(2, raw.byteLength));
  if (head[0] !== 0x1f || head[1] !== 0x8b) return readAsset<H>(raw);
  const out = new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"));
  return readAsset<H>(await new Response(out).arrayBuffer());
}

export const loadClip = (id: string, body: Body, signal?: AbortSignal) =>
  get<ClipHeader>(modelFile.clip(id, body), signal);

// O corpo pesa mais que o movimento e serve a muitos exercícios: fica só o último de cada tipo.
const last = new Map<string, { url: string; asset: Promise<Asset> }>();
function shared<H extends Header>(
  kind: "rig" | "mesh" | "equipment",
  name: string,
): Promise<Asset<H>> {
  const url = modelFile[kind === "equipment" ? "equipment" : "rig"](name);
  const hit = last.get(kind);
  if (hit?.url === url) return hit.asset as Promise<Asset<H>>;
  const asset = get<H>(url);
  last.set(kind, { url, asset });
  // Falhou (sem internet): a próxima abertura tenta de novo.
  asset.catch(() => {
    if (last.get(kind)?.asset === asset) last.delete(kind);
  });
  return asset;
}
export type Rig = { bones: Asset<RigHeader>; mesh: Asset };
export async function loadRig(name: string): Promise<Rig> {
  const bones = await shared<RigHeader>("rig", name);
  return { bones, mesh: await shared("mesh", bones.header.mesh) };
}
export const loadEquipment = (name: string) => shared<Header>("equipment", name);

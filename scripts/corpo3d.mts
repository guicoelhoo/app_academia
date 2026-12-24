// Posa o corpo do acervo talktofit-3d-exercises (MIT) para os movimentos que ele não tem.
// Os modelos guardam, em cada pose, uma matriz por articulação que leva o corpo em repouso até ela.
// Aqui essas matrizes saem de medidas de treino: inclinação do tronco, onde pisa, onde segura.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import type { Body } from "../src/domain/models3d";
import {
  type Asset,
  type ClipHeader,
  type Header,
  readAsset,
  type RigHeader,
} from "../src/player3d/asset";
import { makeJoint, Skin } from "../src/player3d/skin";

export const BASE = "public/exercicios/3d";
export type Side = "L" | "R";
/** Repouso → mundo, por articulação. As mãos ("grip") partem do centro da pegada. */
export type Pose = Map<string, Matrix4>;
export type Ends = [number, number, number, number, number, number];

export const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const mix = MathUtils.lerp;
const rad = MathUtils.degToRad;
export const sign = (side: Side) => (side === "L" ? -1 : 1);
/** Inclina para a frente, em graus. */
export const pitch = (degrees: number) =>
  new Quaternion().setFromAxisAngle(v(1, 0, 0), rad(degrees));

// Centro das articulações com o corpo em repouso, do lado direito. Medido nos movimentos do acervo:
// é o ponto que duas partes vizinhas sempre levam para o mesmo lugar.
const PIVOT = {
  male: {
    waist: [0, 1.05, -0.014],
    neck: [0, 1.487, -0.015],
    hip: [0.096, 0.974, -0.015],
    knee: [0.129, 0.535, -0.066],
    ankle: [0.142, 0.078, -0.084],
    shoulder: [0.19, 1.425, -0.051],
    elbow: [0.295, 1.167, -0.059],
    wrist: [0.396, 0.931, 0.004],
  },
  female: {
    waist: [0, 1.011, -0.032],
    neck: [0, 1.424, -0.033],
    hip: [0.087, 0.941, -0.032],
    knee: [0.089, 0.518, -0.053],
    ankle: [0.103, 0.075, -0.074],
    shoulder: [0.136, 1.361, -0.065],
    elbow: [0.226, 1.105, -0.06],
    wrist: [0.324, 0.915, 0.01],
  },
} as const;
export type Pivot = keyof (typeof PIVOT)["male"];

/** Peça que gira em torno do seu ponto de apoio, levado para `at`. */
const place = (rest: Vector3, at: Vector3, turn: Quaternion) =>
  new Matrix4().compose(at.clone().sub(rest.clone().applyQuaternion(turn)), turn, v(1, 1, 1));

/** Giro que leva um osso e o eixo da dobra, em repouso, até os do mundo. */
function aim(bone: Vector3, hinge: Vector3, toBone: Vector3, toHinge: Vector3) {
  const basis = (a: Vector3, b: Vector3) => {
    const x = a.clone().normalize();
    const y = b.clone().addScaledVector(x, -b.dot(x)).normalize();
    return new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y));
  };
  const turn = basis(toBone, toHinge).multiply(basis(bone, hinge).transpose());
  return new Quaternion().setFromRotationMatrix(turn);
}

/** Onde dobra um membro de dois ossos; `pole` é para onde o cotovelo ou o joelho aponta. */
function bend(a: Vector3, c: Vector3, upper: number, lower: number, pole: Vector3) {
  const line = c.clone().sub(a);
  const reach = line.length();
  line.normalize();
  const out = pole.clone().addScaledVector(line, -pole.dot(line)).normalize();
  const along = Math.min(upper, (upper ** 2 - lower ** 2 + reach ** 2) / (2 * reach));
  const off = Math.sqrt(Math.max(0, upper ** 2 - along ** 2));
  return {
    joint: a.clone().addScaledVector(line, along).addScaledVector(out, off),
    hinge: new Vector3().crossVectors(out, line),
    /** Quanto falta para alcançar, em metros. */
    short: reach - upper - lower,
  };
}

export interface Hold {
  /** Centro da pegada. */
  at: Vector3;
  /** Eixo do que se segura. Palma para cima ou para a frente: (-1, 0, 0). Para trás: (1, 0, 0). */
  bar: Vector3;
  /** Para onde o cotovelo aponta. */
  pole: Vector3;
  /** Quanto a mão dobra no punho em torno da barra, em graus. */
  wrist?: number;
}

export class Figure {
  constructor(readonly sex: Body) {}

  at(name: Pivot, side: Side = "R") {
    const [x, y, z] = PIVOT[this.sex][name];
    return v(sign(side) * x, y, z);
  }
  between(a: Pivot, b: Pivot) {
    return this.at(a).distanceTo(this.at(b));
  }
  /** Do ombro ao centro da pegada, com o braço reto. */
  get arm() {
    const { wrist } = this.palm("R");
    return this.between("shoulder", "elbow") + this.between("elbow", "wrist") + wrist.length();
  }
  /** A mão tem eixos próprios: x ao longo da barra e y para onde os dedos apontam. */
  private palm(side: Side) {
    const { rest, origin } = makeJoint(`grip${side}`, `grip-${this.sex}`, false);
    const wrist = this.at("wrist", side).sub(origin).applyQuaternion(rest.clone().conjugate());
    return { rest, wrist };
  }
  /** Meio do quadril, em repouso. */
  get hips() {
    return this.at("hip").setX(0);
  }

  /** Pelve, tórax e cabeça, com as inclinações em graus. */
  trunk(pose: Pose, hips: Vector3, pelvis: number, chest: number, head: number) {
    pose.set("pelvis", place(this.hips, hips, pitch(pelvis)));
    const waist = this.at("waist");
    pose.set("chest", place(waist, waist.clone().applyMatrix4(pose.get("pelvis")!), pitch(chest)));
    const neck = this.at("neck");
    pose.set("head", place(neck, neck.clone().applyMatrix4(pose.get("chest")!), pitch(head)));
  }

  /** Onde um ponto do corpo em repouso está nesta pose. */
  now(pose: Pose, joint: string, pivot: Pivot, side: Side = "R") {
    return this.at(pivot, side).applyMatrix4(pose.get(joint)!);
  }

  /** Perna do quadril já posto até o tornozelo. */
  leg(pose: Pose, side: Side, ankle: Vector3, foot: Quaternion, pole = v(0, 0, 1)) {
    const hip = this.now(pose, "pelvis", "hip", side);
    const [thigh, shin] = [this.between("hip", "knee"), this.between("knee", "ankle")];
    const { joint, hinge, short } = bend(hip, ankle, thigh, shin, pole);
    if (short > 5e-4) throw new Error(`A perna ${side} não alcança: faltam ${short.toFixed(3)} m`);
    this.legThrough(pose, side, joint, ankle, foot, hinge);
  }

  /** Perna com joelho e tornozelo já escolhidos. */
  legThrough(
    pose: Pose,
    side: Side,
    knee: Vector3,
    ankle: Vector3,
    foot: Quaternion,
    hinge = v(1, 0, 0),
  ) {
    const hip = this.now(pose, "pelvis", "hip", side);
    const rest = (p: Pivot) => this.at(p, side);
    const x = v(1, 0, 0);
    const thigh = aim(rest("knee").sub(rest("hip")), x, knee.clone().sub(hip), hinge);
    const shin = aim(rest("ankle").sub(rest("knee")), x, ankle.clone().sub(knee), hinge);
    pose.set(`thigh${side}`, place(rest("hip"), hip, thigh));
    pose.set(`shin${side}`, place(rest("knee"), knee, shin));
    pose.set(`foot${side}`, place(rest("ankle"), ankle, foot));
  }

  /** Braço inteiro a partir da pegada. `lift`: quanto o ombro sobe com a escápula, em metros. */
  hand(pose: Pose, side: Side, hold: Hold, lift = 0) {
    const rest = (p: Pivot) => this.at(p, side);
    const chest = pose.get("chest")!;
    const shoulder = rest("shoulder")
      .add(v(0, lift, 0))
      .applyMatrix4(chest);
    const { rest: turn, wrist: wristIn } = this.palm(side);
    const x = hold.bar.clone().normalize();
    const [upper, lower] = [this.between("shoulder", "elbow"), this.between("elbow", "wrist")];

    let fingers = hold.at.clone().sub(shoulder);
    let hand = new Quaternion();
    let wrist = hold.at;
    let elbow = { joint: shoulder, hinge: x, short: 0 };
    for (let i = 0; i < 12; i++) {
      const y = fingers.clone().addScaledVector(x, -fingers.dot(x)).normalize();
      y.applyAxisAngle(x, rad(hold.wrist ?? 0));
      const basis = new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y));
      hand = new Quaternion().setFromRotationMatrix(basis);
      wrist = wristIn.clone().applyQuaternion(hand).add(hold.at);
      elbow = bend(shoulder, wrist, upper, lower, hold.pole);
      fingers = wrist.clone().sub(elbow.joint);
    }
    if (elbow.short > 5e-4)
      throw new Error(`O braço ${side} não alcança: faltam ${elbow.short.toFixed(3)} m`);

    const [bone, fore] = [rest("elbow").sub(rest("shoulder")), rest("wrist").sub(rest("elbow"))];
    const hinge = new Vector3().crossVectors(bone, fore);
    const upperTurn = aim(bone, hinge, elbow.joint.clone().sub(shoulder), elbow.hinge);
    const foreTurn = aim(fore, hinge, wrist.clone().sub(elbow.joint), elbow.hinge);
    pose.set(`upper${side}`, place(rest("shoulder"), shoulder, upperTurn));
    // O antebraço torce aos poucos, do cotovelo ao punho.
    const axis = fore.clone().normalize();
    const off = foreTurn.clone().conjugate().multiply(hand).multiply(turn.clone().conjugate());
    let twist = 2 * Math.atan2(axis.dot(v(off.x, off.y, off.z)), off.w);
    twist = MathUtils.euclideanModulo(twist + Math.PI, 2 * Math.PI) - Math.PI;
    const step = MathUtils.clamp(twist / 3, -0.7, 0.7);
    for (let i = 0; i < 3; i++) {
      const turned = foreTurn.clone().multiply(new Quaternion().setFromAxisAngle(axis, i * step));
      pose.set(`fore${i}${side}`, place(rest("elbow"), elbow.joint, turned));
    }
    pose.set(`grip${side}`, new Matrix4().compose(hold.at, hand, v(1, 1, 1)));
    return { shoulder, elbow: elbow.joint, wrist, twist: MathUtils.radToDeg(twist) };
  }
}

const open = <H extends Header>(file: string) => {
  const raw = gunzipSync(readFileSync(`${BASE}/${file}.gz`));
  const start = raw.readUInt32LE(4);
  return {
    asset: readAsset<H>(
      raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer,
    ),
    payload: raw.subarray(start),
  };
};
export function openRig(name: string) {
  const bones = open<RigHeader>(`corpos/${name}`).asset;
  return { bones, mesh: open(`corpos/${bones.header.mesh}`).asset };
}

/** Um movimento do acervo, de onde vêm o apoio dos pés, a máquina e os músculos pintados. */
export class Source {
  readonly header: ClipHeader;
  private readonly sex: Body;
  private readonly asset: Asset<ClipHeader>;
  readonly time: Float32Array;
  readonly keys: number;
  readonly joints: string[];
  private readonly faces: Uint16Array;
  private readonly samples: Float32Array;
  private readonly ends: Float32Array | null;
  private readonly moving: number;
  constructor(id: string, sex: Body) {
    const { asset } = open<ClipHeader>(`clips/${id}-${sex}`);
    this.asset = asset;
    this.sex = sex;
    this.header = asset.header;
    this.faces = asset.array("faces", Uint16Array);
    this.time = asset.floats(this.header.time);
    this.samples = asset.floats(this.header.path);
    this.joints = open<RigHeader>(`corpos/${this.header.rig}`).asset.header.joints;
    this.keys = this.samples.length / 12 / this.joints.length;
    this.moving = (this.header.parts ?? []).filter((p) => p.length === 4).length;
    this.ends = this.moving ? asset.floats(`${this.header.path}Parts`) : null;
  }
  /** O corpo com pele, para medir. */
  get skin() {
    return new Skin(this.asset, openRig(this.header.rig));
  }
  /** Os triângulos da malha, na ordem em que os músculos os numeram. */
  get triangles() {
    this.sameMesh();
    return openRig(this.header.rig).mesh.array("indices", Uint16Array);
  }
  /** A numeração só vale na mesma malha, e os movimentos daqui usam a do corpo "grip". */
  private sameMesh() {
    const mesh = (rig: string) => openRig(rig).bones.header.mesh;
    if (mesh(this.header.rig) !== mesh(`exercise-human-v2-grip-${this.sex}`))
      throw new Error(`Os músculos de ${this.header.rig} são de outra malha`);
  }
  /** Os triângulos pintados de um músculo; o primeiro é o 1. */
  group(index: number) {
    this.sameMesh();
    const from = this.header.counts.slice(1, index).reduce((sum, n) => sum + n / 3, 0);
    return this.faces.subarray(from, from + this.header.counts[index] / 3);
  }
  pose(key: number): Pose {
    const pose: Pose = new Map();
    this.joints.forEach((name, i) => {
      const m = this.samples.subarray(12 * (this.joints.length * key + i));
      // prettier-ignore
      pose.set(name, new Matrix4().set(
        m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8], m[9], m[10], m[11], 0, 0, 0, 1,
      ));
    });
    return pose;
  }
  /** As peças nesta pose: as paradas trazem as pontas; as que se movem, também, à parte. */
  parts(key: number): { look: number[]; ends: Ends; moves: boolean }[] {
    let at = 6 * this.moving * key;
    return (this.header.parts ?? []).map((part) => {
      const moves = part.length === 4;
      const ends = moves ? [...this.ends!.subarray(at, at + 6)] : part.slice(4);
      if (moves) at += 6;
      return { look: part.slice(0, 4), ends: ends as Ends, moves };
    });
  }
}

export { Skin };

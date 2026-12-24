// Gera os exercícios em 3D que o acervo talktofit-3d-exercises não tem (OWN_IDS), sobre os mesmos
// corpos. Rode depois de scripts/modelos3d.mts e antes de scripts/capas3d.mts:
//   npx tsx scripts/movimentos3d.mts                 (todos)
//   npx tsx scripts/movimentos3d.mts ab-wheel-rollout
// Os corpos, os músculos pintados e as máquinas aproveitadas são do acervo (MIT); as poses são
// daqui. Medidas em metros: x para o lado esquerdo do corpo é negativo, y para cima, z para a frente.
import { writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { MathUtils, Vector3 } from "three";
import { type Body, OWN_IDS } from "../src/domain/models3d";
import { type ClipHeader, type Header, readAsset } from "../src/player3d/asset";
import {
  BASE,
  type Ends,
  Figure,
  mix,
  openRig,
  pitch,
  type Pose,
  type Side,
  sign,
  Skin,
  Source,
  v,
} from "./corpo3d.mjs";
import { pack } from "./pacote3d.mjs";

const SIDES: Side[] = ["L", "R"];
const FPS = 30;
const { cos, sin, sqrt, PI, max, min, abs } = Math;
const rad = MathUtils.degToRad;
const smooth = (x: number) => MathUtils.smootherstep(x, 0, 1);

// Peças: forma, largura, profundidade e cor; depois, as duas pontas.
type Part = { look: [number, number, number, number]; ends: Ends };
const RUBBER = 0x394349;
const STEEL = 0xbac1c2;
const DARK = 0x89979c;
const FRAME = 0x59676e;
const PLATE = 0x485358;
const tube = (d: number, color: number, ...ends: Ends): Part => ({ look: [0, d, d, color], ends });
const box = (w: number, d: number, color: number, ...ends: Ends): Part => ({
  look: [1, w, d, color],
  ends,
});
const ball = (d: number, color: number, x: number, y: number, z: number): Part => ({
  look: [2, d, d, color],
  ends: [x, y - d / 2, z, x, y + d / 2, z],
});

interface Frame {
  pose: Pose;
  moving?: Part[];
}
interface Clip {
  /** Pele: "overhead" aguenta melhor o braço acima da cabeça. */
  skin: "grip" | "overhead";
  /** Os músculos pintados: os triângulos de cada um e quanto trabalha, de 0 a 1. */
  muscles: [faces: Iterable<number>, share: number][];
  fixed?: Part[];
  prop?: string;
  keys: number;
  /** A pose no ponto `u` do caminho, de 0 a 1. */
  frame(u: number, key: number): Frame;
  /** Onde cada quadro está no caminho. */
  time: number[] | Float32Array;
  /** Pés e joelhos no chão: [x, z]. */
  ground: [number, number][];
  /** De onde a câmera olha. */
  from: [number, number, number];
}

/** Ida, pausa, volta e pausa, em segundos. */
function rep(go: number, hold: number, back: number, rest: number) {
  const time: number[] = [];
  const total = go + hold + back + rest;
  for (let f = 0; f < Math.round(total * FPS); f++) {
    const t = f / FPS;
    if (t < go) time.push(smooth(t / go));
    else if (t < go + hold) time.push(1);
    else if (t < go + hold + back) time.push(1 - smooth((t - go - hold) / back));
    else time.push(0);
  }
  return time;
}

/** Os mesmos músculos do movimento do acervo. */
const like = (from: Source): Clip["muscles"] =>
  from.header.share.map((share, i) => [from.group(i + 1), share]);

/** A lombar: a faixa ao lado da coluna, da bacia às costelas. `standing` tem o corpo reto. */
function lowerBack(fig: Figure, standing: Source) {
  const { skin, triangles } = standing;
  skin.pose(0);
  const { y, z } = fig.now(standing.pose(0), "chest", "waist");
  const faces: number[] = [];
  const middle = v(0, 0, 0);
  const corner = v(0, 0, 0);
  for (let f = 0; 3 * f < triangles.length; f++) {
    middle.set(0, 0, 0);
    for (let i = 0; i < 3; i++)
      middle.add(corner.fromArray(skin.points, 3 * skin.weld[triangles[3 * f + i]]));
    middle.divideScalar(3);
    const high = middle.y - y;
    if (abs(middle.x) < 0.075 && high > -0.05 && high < 0.17 && middle.z < z - 0.02) faces.push(f);
  }
  return faces;
}

/** Palma para cima (0°) até palma para dentro (90°), com o antebraço dobrado `flex` graus. */
function palm(side: Side, turn: number, flex: number) {
  const ahead = v(0, sin(rad(flex)), cos(rad(flex)));
  return v(-cos(rad(turn)), 0, 0).addScaledVector(ahead, -sign(side) * sin(rad(turn)));
}

/** Rosca: a mão gira em volta do cotovelo, que quase não sai do lugar. */
function curl(
  fig: Figure,
  pose: Pose,
  side: Side,
  o: { flex: number; hand: number; elbow: number; ahead: number; turn: number },
) {
  const s = sign(side);
  const shoulder = fig.now(pose, "chest", "shoulder", side);
  const across = s * o.elbow - shoulder.x;
  const upper = fig.between("shoulder", "elbow");
  const down = sqrt(upper ** 2 - across ** 2 - o.ahead ** 2);
  const elbow = shoulder.clone().add(v(across, -down, o.ahead));
  const fore = fig.arm - upper;
  const inward = s * (o.hand - o.elbow);
  const reach = sqrt(fore ** 2 - inward ** 2);
  const at = elbow.clone().add(v(inward, -reach * cos(rad(o.flex)), reach * sin(rad(o.flex))));
  const bar = palm(side, o.turn, o.flex);
  fig.hand(pose, side, {
    at,
    bar,
    pole: elbow
      .clone()
      .sub(shoulder)
      .add(v(0, 0, -0.05)),
  });
  return at;
}

const clips: Record<string, (sex: Body) => Clip> = {
  "ab-wheel-rollout": (sex) => {
    const fig = new Figure(sex);
    const crunch = new Source("kneeling-cable-crunch", sex);
    const legs = crunch.pose(0);
    const MAT = 0.014;
    const RADIUS = 0.095;
    const HANDS = 0.112;
    const lift = (joint: string) => {
      const m = legs.get(joint)!.clone();
      m.elements[13] += MAT;
      return m;
    };
    let roll = 0;
    const posed = (u: number) => {
      const pose: Pose = new Map();
      for (const side of SIDES)
        for (const joint of ["shin", "foot"]) pose.set(joint + side, lift(joint + side));
      const knee = fig.now(pose, "shinR", "knee");
      const thigh = fig.between("hip", "knee");
      const flat = sqrt(thigh ** 2 - (knee.x - fig.at("hip").x) ** 2);
      const lean = rad(mix(4, 65, u));
      const hips = v(0, knee.y + flat * cos(lean), knee.z + flat * sin(lean));
      // Abdômen firme: a lombar não afunda, e o tronco fica um pouco arredondado.
      const chest = mix(80, 77, u);
      fig.trunk(pose, hips, mix(62, 69, u), chest, mix(76, 71, u));
      for (const side of SIDES) {
        const at = fig.now(pose, `shin${side}`, "knee", side);
        const ankle = fig.now(pose, `foot${side}`, "ankle", side);
        const foot = pose.get(`foot${side}`)!;
        const shin = pose.get(`shin${side}`)!;
        fig.legThrough(pose, side, at, ankle, pitch(0));
        pose.set(`foot${side}`, foot);
        pose.set(`shin${side}`, shin);
      }
      const raise = mix(0.01, 0.03, u);
      const shoulder = fig
        .at("shoulder")
        .add(v(0, raise, 0))
        .applyMatrix4(pose.get("chest")!);
      const drop = shoulder.y - RADIUS;
      const reach = sqrt((0.985 * fig.arm) ** 2 - drop ** 2 - (shoulder.x - HANDS) ** 2);
      const z = shoulder.z + reach;
      for (const side of SIDES)
        fig.hand(
          pose,
          side,
          {
            at: v(sign(side) * HANDS, RADIUS, z),
            bar: v(1, 0, 0),
            pole: v(sign(side), 0.25, -0.25),
          },
          raise,
        );
      return { pose, z };
    };
    const start = posed(0).z;
    return {
      skin: "overhead",
      muscles: like(crunch),
      fixed: [box(0.52, 0.72, 0x3f4a5a, 0, 0, -0.2, 0, MAT, -0.2)],
      keys: 41,
      time: rep(2, 0.35, 1.9, 0.45),
      ground: [
        [-0.112, 0],
        [0.112, 0],
        [0, 0.8],
      ],
      from: [-1, 0.2, 0.42],
      frame(u) {
        const { pose, z } = posed(u);
        roll = (z - start) / RADIUS;
        const disc = (d: number, half: number, color: number) =>
          tube(d, color, -half, RADIUS, z, half, RADIUS, z);
        const moving = [
          disc(2 * RADIUS, 0.021, RUBBER),
          disc(1.62 * RADIUS, 0.024, 0xff5722),
          disc(0.05, 0.036, RUBBER),
          disc(0.02, 0.19, STEEL),
        ];
        for (const side of SIDES) {
          const s = sign(side);
          moving.push(tube(0.034, RUBBER, s * 0.055, RADIUS, z, s * 0.185, RADIUS, z));
          // Os raios mostram que a roda gira.
          for (let i = 0; i < 3; i++) {
            const a = roll + (2 * PI * i) / 3;
            const [y1, z1] = [RADIUS + 0.068 * cos(a), z + 0.068 * sin(a)];
            moving.push(tube(0.013, RUBBER, s * 0.025, RADIUS, z, s * 0.025, y1, z1));
          }
        }
        return { pose, moving };
      },
    };
  },

  "barbell-good-morning": (sex) => {
    const fig = new Figure(sex);
    const squat = new Source("barbell-squat", sex);
    const hinge = new Source("barbell-stiff-leg-deadlifts", sex);
    const stand = squat.pose(0);
    const chest0 = stand.get("chest")!.clone().invert();
    const held = [...stand.keys()].filter((j) => /^(upper|fore|grip)/.test(j));
    const bar = squat.parts(0).filter((p) => p.moves);
    const hips0 = fig.hips.applyMatrix4(stand.get("pelvis")!);
    const [thigh, shin] = [fig.between("hip", "knee"), fig.between("knee", "ankle")];
    return {
      skin: "grip",
      // Lombar, posterior da coxa e glúteo
      muscles: [
        [lowerBack(fig, new Source("barbell-curl", sex)), 1],
        [hinge.group(2), 1],
        [hinge.group(1), 0.6],
      ],
      keys: 31,
      time: rep(1.9, 0.3, 1.5, 0.45),
      ground: SIDES.map((side) => {
        const p = fig.now(stand, `foot${side}`, "ankle", side);
        return [p.x, p.z + 0.06];
      }),
      from: [-1, 0.3, -0.6],
      frame(u) {
        const pose: Pose = new Map();
        // O quadril vai para trás com a canela em pé; o joelho só destrava.
        const ankle = fig.now(stand, "footR", "ankle");
        const wide = ankle.x - fig.at("hip").x;
        const lean = rad(mix(0, 31, u));
        const low = v(
          0,
          ankle.y + shin + thigh * cos(rad(31)) - wide ** 2 / (2 * (thigh + shin)),
          ankle.z - 0.01 - thigh * sin(rad(31)),
        );
        const back = lean / rad(31);
        const hips = hips0.clone().lerp(low, back);
        // No meio do caminho a perna continua quase esticada: o quadril desce em arco.
        hips.y += 0.02 * sin(PI * back);
        const tilt = mix(4, 62, u);
        fig.trunk(pose, hips, tilt, tilt, mix(3, 47, u));
        for (const side of SIDES) {
          const foot = stand.get(`foot${side}`)!;
          const from = fig.now(stand, `foot${side}`, "ankle", side);
          fig.leg(pose, side, from, pitch(0), v(sign(side) * 0.25, 0, 1));
          pose.set(`foot${side}`, foot.clone());
        }
        // Braços e barra vão presos ao tronco.
        const moved = pose.get("chest")!.clone().multiply(chest0);
        for (const joint of held) pose.set(joint, moved.clone().multiply(stand.get(joint)!));
        const moving = bar.map(({ look, ends }) => {
          const a = v(ends[0], ends[1], ends[2]).applyMatrix4(moved);
          const b = v(ends[3], ends[4], ends[5]).applyMatrix4(moved);
          return { look: look as Part["look"], ends: [...a.toArray(), ...b.toArray()] as Ends };
        });
        return { pose, moving };
      },
    };
  },

  "ez-bar-curl": (sex) => {
    const fig = new Figure(sex);
    const donor = new Source("barbell-curl", sex);
    const stand = donor.pose(0);
    const narrow = sex === "female" ? 0.86 : 1;
    const HANDS = 0.172 * narrow;
    const TURN = 24;
    return {
      skin: "grip",
      muscles: like(donor),
      keys: 25,
      time: rep(1.1, 0.25, 1.6, 0.4),
      ground: [
        [-0.187, 0],
        [0.187, 0],
      ],
      from: [-0.75, 0.1, 1],
      frame(u) {
        const pose: Pose = new Map(stand);
        const flex = mix(24, 136, u);
        let at = v(0, 0, 0);
        for (const side of SIDES)
          at = curl(fig, pose, side, {
            flex,
            hand: HANDS,
            elbow: fig.at("shoulder").x + 0.03,
            // Embaixo, a barra para na frente da coxa.
            ahead: mix(0.068, 0.05, u),
            turn: TURN,
          });
        // Barra W: a dobra segue a inclinação da mão.
        const out = v(0, sin(rad(flex)), cos(rad(flex)));
        const slope = Math.tan(rad(TURN));
        const point = (x: number, off: number) => v(x, at.y, at.z).addScaledVector(out, off);
        const [inner, outer] = [HANDS - 0.062, HANDS + 0.062];
        const line: [number, number][] = [
          [0, 0.012],
          [0.045, 0.012],
          [inner, (inner - HANDS) * slope],
          [outer, (outer - HANDS) * slope],
          [outer + 0.055, 0],
          [0.6, 0],
        ];
        const moving: Part[] = [];
        for (const side of SIDES) {
          const s = sign(side);
          for (let i = 1; i < line.length; i++) {
            const a = point(s * line[i - 1][0], line[i - 1][1]);
            const b = point(s * line[i][0], line[i][1]);
            moving.push(tube(0.029, STEEL, ...(a.toArray() as V3), ...(b.toArray() as V3)));
            if (i > 1) moving.push(ball(0.029, STEEL, a.x, a.y, a.z));
          }
          const c = point(0, 0);
          const ring = (d: number, color: number, a: number, b: number) =>
            moving.push(tube(d, color, s * a, c.y, c.z, s * b, c.y, c.z));
          ring(0.046, STEEL, 0.375, 0.6);
          ring(0.085, DARK, 0.375, 0.39);
          ring(0.2, PLATE, 0.392, 0.432);
          ring(0.168, RUBBER, 0.39, 0.434);
          ring(0.1, PLATE, 0.388, 0.436);
          ring(0.07, RUBBER, 0.436, 0.466);
        }
        return { pose, moving };
      },
    };
  },

  "dumbbell-alternating-curl": (sex) => {
    const fig = new Figure(sex);
    const donor = new Source("barbell-curl", sex);
    const stand = donor.pose(0);
    // Um braço de cada vez: o caminho inteiro é uma repetição de cada lado.
    const KEYS = 49;
    const one = rep(1.1, 0.25, 1.5, 0.35);
    const half = (KEYS - 1) / 2;
    const quarter = half / 2;
    const path = [...one, ...one].map((t, f) => {
      const second = f >= one.length;
      const g = second ? f - one.length : f;
      const down = g >= Math.round(1.35 * FPS);
      const key = down ? half - t * quarter : t * quarter;
      return ((second ? half : 0) + key) / (KEYS - 1);
    });
    const low = { hand: sex === "female" ? 0.262 : 0.3, elbow: 0.045 };
    return {
      skin: "grip",
      muscles: like(donor),
      prop: "equipment-dumbbell-round-v1",
      keys: KEYS,
      time: path,
      ground: [
        [-0.187, 0],
        [0.187, 0],
      ],
      from: [-0.6, 0.1, 1],
      frame(u, key) {
        const pose: Pose = new Map(stand);
        SIDES.forEach((side, i) => {
          const at = key - i * half;
          const t = at < 0 || at > half ? 0 : 1 - abs(at - quarter) / quarter;
          curl(fig, pose, side, {
            flex: mix(9, 134, t),
            hand: mix(low.hand, low.hand - 0.055, smooth(t)),
            elbow: fig.at("shoulder").x + low.elbow,
            ahead: mix(-0.005, 0.04, t),
            // Sobe girando a palma para cima.
            turn: mix(82, 0, smooth(min(1, t / 0.55))),
          });
        });
        return { pose };
      },
    };
  },

  "standing-leg-curl": (sex) => {
    const fig = new Figure(sex);
    const donor = new Source("lying-leg-curl", sex);
    const [thigh, shin] = [fig.between("hip", "knee"), fig.between("knee", "ankle")];
    const STEP = 0.1;
    const hip = fig.at("hip").x;
    const plant = v(-hip - 0.012, STEP + fig.at("ankle").y, -0.03);
    const hips = v(0, plant.y + (thigh + shin) * 0.994, 0.015);
    const knee = v(hip, hips.y - thigh * cos(rad(1)), hips.z + thigh * sin(rad(1)));
    const reach = shin * 0.86;
    const grip = { x: 0.2, y: hips.y + 0.17, z: 0.47 };
    const pad = hips.z + (sex === "female" ? 0.105 : 0.13);
    const post = 0.62;
    const axle = hip + 0.17;
    const across = (d: number, color: number, x: number, w: number) =>
      tube(d, color, x - w / 2, knee.y, knee.z, x + w / 2, knee.y, knee.z);
    return {
      skin: "grip",
      muscles: like(donor),
      keys: 31,
      time: rep(1.1, 0.35, 1.7, 0.4),
      ground: [[-0.1, 0.02]],
      fixed: [
        // Base, coluna e degrau do pé de apoio
        box(0.075, 0.075, FRAME, 0, 0.04, -0.42, 0, 0.04, post + 0.1),
        box(0.075, 0.075, FRAME, -0.36, 0.04, -0.42, 0.36, 0.04, -0.42),
        box(0.075, 0.075, FRAME, -0.36, 0.04, post, 0.36, 0.04, post),
        ...[-0.36, 0.36].flatMap((x) =>
          [-0.42, post].map((z) => box(0.09, 0.09, RUBBER, x - 0.027, 0.04, z, x + 0.027, 0.04, z)),
        ),
        box(0.23, 0.36, RUBBER, -0.125, STEP - 0.02, 0.03, -0.125, STEP, 0.03),
        box(0.06, 0.06, FRAME, -0.125, 0.04, 0.03, -0.125, STEP - 0.02, 0.03),
        box(0.06, 0.06, FRAME, -0.125, 0.04, 0.03, 0, 0.04, 0.03),
        box(0.075, 0.075, FRAME, 0, 0.04, post, 0, grip.y + 0.04, post),
        // Almofada na frente das coxas e apoio das mãos
        box(0.4, 0.07, RUBBER, 0, knee.y + 0.1, pad, 0, hips.y - 0.03, pad),
        box(0.3, 0.02, DARK, 0, knee.y + 0.12, pad + 0.044, 0, hips.y - 0.05, pad + 0.044),
        box(0.055, 0.055, FRAME, 0, hips.y - 0.17, pad + 0.05, 0, hips.y - 0.17, post),
        box(0.05, 0.05, FRAME, 0, grip.y, post, 0, grip.y, grip.z),
        tube(0.03, STEEL, -0.3, grip.y, grip.z, 0.3, grip.y, grip.z),
        tube(0.037, RUBBER, -0.29, grip.y, grip.z, -0.12, grip.y, grip.z),
        tube(0.037, RUBBER, 0.12, grip.y, grip.z, 0.29, grip.y, grip.z),
        // Eixo da alavanca, na altura do joelho
        box(0.06, 0.06, FRAME, axle + 0.02, knee.y, knee.z, axle + 0.02, knee.y, post),
        box(0.06, 0.06, FRAME, 0, knee.y, post, axle + 0.05, knee.y, post),
        across(0.13, RUBBER, axle, 0.07),
        across(0.08, STEEL, axle, 0.08),
        across(0.03, FRAME, axle, 0.086),
      ],
      from: [-1, 0.14, -0.62],
      frame(u) {
        const pose: Pose = new Map();
        const flex = rad(mix(7, 108, u));
        fig.trunk(pose, hips, mix(10, 13, u), 14, 8);
        fig.leg(pose, "L", plant, pitch(0));
        const bone = v(0, -cos(flex), -sin(flex));
        const ankle = knee.clone().addScaledVector(bone, shin);
        const foot = MathUtils.radToDeg(flex) + mix(4, -6, u);
        fig.legThrough(pose, "R", knee, ankle, pitch(foot));
        for (const side of SIDES)
          fig.hand(pose, side, {
            at: v(sign(side) * grip.x, grip.y, grip.z),
            bar: v(1, 0, 0),
            pole: v(sign(side) * 0.7, -1, -0.3),
          });
        // O rolo fica atrás do tornozelo e gira com a canela.
        const behind = v(0, sin(flex), -cos(flex));
        const roller = knee
          .clone()
          .addScaledVector(bone, reach)
          .addScaledVector(behind, sex === "female" ? 0.097 : 0.108);
        const arm = v(axle + 0.012, 0, 0);
        const wide = (d: number, color: number, a: number, b: number) =>
          tube(d, color, a, roller.y, roller.z, b, roller.y, roller.z);
        const weight = knee.clone().addScaledVector(bone, -0.17);
        const disc = (d: number, color: number, w: number) =>
          tube(d, color, axle + 0.09 - w, weight.y, weight.z, axle + 0.09 + w, weight.y, weight.z);
        return {
          pose,
          moving: [
            wide(0.032, STEEL, hip - 0.1, arm.x),
            wide(0.115, RUBBER, hip - 0.095, hip + 0.105),
            box(0.045, 0.045, FRAME, arm.x, weight.y, weight.z, arm.x, roller.y, roller.z),
            tube(0.045, STEEL, arm.x, weight.y, weight.z, axle + 0.16, weight.y, weight.z),
            disc(0.24, PLATE, 0.026),
            disc(0.196, RUBBER, 0.028),
            disc(0.09, STEEL, 0.034),
          ],
        };
      },
    };
  },

  "leaning-hip-abduction": (sex) => {
    const fig = new Figure(sex);
    const donor = new Source("machine-hip-abduction", sex);
    const first = donor.parts(0);
    // Tronco à frente, segurando a máquina: a coxa fica mais dobrada e o glúteo pega mais.
    const post = first.find((p) => p.look[0] === 1 && p.ends[0] === 0.25 && p.ends[4] > 1);
    const [x, z] = [0.25, post?.ends[2] ?? 0.952];
    const grip = v(x, 0.93, z - 0.27);
    return {
      skin: "grip",
      muscles: like(donor),
      keys: donor.keys,
      time: donor.time,
      ground: [],
      from: [-1.1, 0.3, 0.75],
      fixed: [
        ...first
          .filter((p) => !p.moves)
          .map(({ look, ends }) => ({ look: look as Part["look"], ends })),
        ...SIDES.flatMap((side) => {
          const s = sign(side) * x;
          return [
            tube(0.03, STEEL, s, grip.y, z, s, grip.y, grip.z - 0.06),
            tube(0.037, RUBBER, s, grip.y, grip.z + 0.06, s, grip.y, grip.z - 0.065),
          ];
        }),
      ],
      frame(_, key) {
        const source = donor.pose(key);
        const pose: Pose = new Map(source);
        const hips = fig.hips.applyMatrix4(source.get("pelvis")!);
        fig.trunk(pose, hips, 20, 37, 26);
        for (const side of SIDES)
          fig.hand(pose, side, {
            at: grip.clone().setX(sign(side) * x),
            bar: palm(side, 90, 0),
            pole: v(sign(side) * 0.8, -1, -0.2),
          });
        return {
          pose,
          moving: donor
            .parts(key)
            .filter((p) => p.moves)
            .map(({ look, ends }) => ({ look: look as Part["look"], ends })),
        };
      },
    };
  },

  "underhand-lat-pulldown": (sex) => {
    const fig = new Figure(sex);
    const donor = new Source("wide-grip-lat-pulldown", sex);
    const pull = new Source("pull-ups", sex);
    const seat = donor.pose(0);
    const first = donor.parts(0);
    const all = first.map((p, i) => ({ ...p, i }));
    // A barra larga do acervo sai; ficam a máquina, os pesos, o cabo e o engate da barra.
    const cable = all.findLast((p) => p.moves)!;
    const hook = all.filter(
      (p) => p.moves && p.ends[0] === 0 && p.ends[3] === 0 && p.i !== cable.i,
    );
    const old = v(cable.ends[3], cable.ends[4] - 0.079, cable.ends[5]);
    const stack = hook.filter((p) => abs(p.ends[2] - old.z) > 0.2);
    const latch = hook.filter((p) => abs(p.ends[2] - old.z) <= 0.2);
    const hips = fig.hips.applyMatrix4(seat.get("pelvis")!);
    const HANDS = sex === "female" ? 0.17 : 0.205;
    const trunk = (pose: Pose, u: number) =>
      fig.trunk(pose, hips, mix(-3, -9, u), mix(-3, -14, u), mix(-4, -8, u));
    const shoulder = (u: number) => {
      const pose: Pose = new Map(seat);
      trunk(pose, u);
      return fig
        .at("shoulder")
        .add(v(0, raise(u), 0))
        .applyMatrix4(pose.get("chest")!);
    };
    const raise = (u: number) => mix(0.045, -0.012, u);
    const top = shoulder(0);
    top.y += sqrt((0.975 * fig.arm) ** 2 - 0.12 ** 2 - (top.x - HANDS) ** 2);
    top.z += 0.12;
    const low = shoulder(1);
    low.y += 0.03;
    low.z += sex === "female" ? 0.2 : 0.215;
    return {
      skin: "overhead",
      // Costas, bíceps e meio das costas
      muscles: [
        [pull.group(1), 1],
        [pull.group(2), 0.43],
        [pull.group(3), 0.21],
      ],
      keys: 41,
      time: rep(1.2, 0.3, 1.8, 0.4),
      ground: SIDES.map((side) => {
        const p = fig.now(seat, `foot${side}`, "ankle", side);
        return [p.x, p.z + 0.05];
      }),
      from: donor.header.camera.from,
      fixed: first
        .filter((p) => !p.moves)
        .map(({ look, ends }) => ({ look: look as Part["look"], ends })),
      frame(u) {
        const pose: Pose = new Map(seat);
        trunk(pose, u);
        const at = top.clone().lerp(low, u);
        // A barra desce rente ao rosto, sem encostar.
        at.z += 0.035 * sin(PI * u);
        for (const side of SIDES)
          fig.hand(
            pose,
            side,
            {
              at: at.clone().setX(sign(side) * HANDS),
              bar: v(-1, 0, 0),
              pole: v(sign(side) * 0.28, mix(-0.3, -1, u), mix(1, 0.05, u)),
            },
            raise(u),
          );
        const shift = at.clone().sub(old);
        const rise = (top.y - at.y) / 2;
        const move = (p: (typeof all)[number], by: Vector3, tail = by): Part => {
          const [a, b, c, d, e, f] = p.ends;
          return {
            look: p.look as Part["look"],
            ends: [a + by.x, b + by.y, c + by.z, d + tail.x, e + tail.y, f + tail.z],
          };
        };
        const still = v(0, 0, 0);
        const across = (d: number, color: number, a: number, b: number) =>
          tube(d, color, a, at.y, at.z, b, at.y, at.z);
        return {
          pose,
          moving: [
            // O cabo dos pesos vai até o alto da máquina: só a ponta de baixo sobe.
            ...stack.map((p) => move(p, v(0, rise, 0), p.ends[4] > 2 ? still : v(0, rise, 0))),
            ...latch.map((p) => move(p, shift.clone().setX(0))),
            move(cable, still, shift.clone().setX(0)),
            across(0.03, STEEL, -0.4, 0.4),
            across(0.037, RUBBER, HANDS - 0.075, HANDS + 0.075),
            across(0.037, RUBBER, -HANDS - 0.075, -HANDS + 0.075),
            across(0.04, STEEL, 0.392, 0.404),
            across(0.04, STEEL, -0.404, -0.392),
          ],
        };
      },
    };
  },
};
type V3 = [number, number, number];

/** O que a câmera precisa mostrar, visto de `from`, em todos os quadros. */
function frameCamera(skin: Skin, from: V3, still: number[][], looks: number[][]) {
  const back = v(...from).normalize();
  const right = v(0, 1, 0).cross(back).normalize();
  const up = back.clone().cross(right);
  const box = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
  const p = v(0, 0, 0);
  const add = (x: number, y: number, z: number, r = 0) => {
    p.set(x, y, z);
    [right, up, back].forEach((axis, i) => {
      box[2 * i] = min(box[2 * i], p.dot(axis) - r);
      box[2 * i + 1] = max(box[2 * i + 1], p.dot(axis) + r);
    });
  };
  const ends = (e: ArrayLike<number>, at: number, look: number[]) => {
    const r = max(look[1], look[2]) / 2;
    add(e[at], e[at + 1], e[at + 2], r * 0.8);
    add(e[at + 3], e[at + 4], e[at + 5], r * 0.8);
  };
  for (const part of still) ends(part, 4, part);
  for (let f = 0; f < skin.frames; f += 4) {
    skin.pose(f);
    for (let i = 0; i < skin.points.length; i += 30)
      add(skin.points[i], skin.points[i + 1], skin.points[i + 2]);
    looks.forEach((look, i) => ends(skin.ends, 6 * i, look));
  }
  const middle = v(0, 0, 0);
  [right, up, back].forEach((axis, i) =>
    middle.addScaledVector(axis, (box[2 * i] + box[2 * i + 1]) / 2),
  );
  return {
    center: middle.toArray() as V3,
    from,
    width: (box[1] - box[0]) * 1.06,
    height: (box[3] - box[2]) * 1.06,
  };
}

/** Os triângulos de cada músculo, sem repetir os da divisa entre dois deles. */
function paint(muscles: Clip["muscles"], { header }: { header: Header }) {
  const used = new Set<number>();
  const sizes = muscles.map(([faces]) => {
    const before = used.size;
    for (const face of faces) used.add(face);
    return 3 * (used.size - before);
  });
  const total = header.layout.indices[1] / Uint16Array.BYTES_PER_ELEMENT;
  return { faces: Uint16Array.from(used), counts: [total - 3 * used.size, ...sizes] };
}

async function build(id: string, sex: Body) {
  const clip = clips[id](sex);
  const rig = `exercise-human-v2-${clip.skin}-${sex}`;
  const { bones, mesh } = openRig(rig);
  const { faces, counts } = paint(clip.muscles, mesh);
  const { joints } = bones.header;

  const path = new Float32Array(clip.keys * joints.length * 12);
  const ends: number[] = [];
  let looks: number[][] = [];
  for (let key = 0; key < clip.keys; key++) {
    const { pose, moving = [] } = clip.frame(key / (clip.keys - 1), key);
    joints.forEach((name, i) => {
      const m = pose.get(name)?.elements;
      if (!m) throw new Error(`${id}: falta a pose de "${name}"`);
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 4; c++) path[12 * (joints.length * key + i) + 4 * r + c] = m[4 * c + r];
    });
    looks = moving.map((p) => p.look);
    ends.push(...moving.flatMap((p) => p.ends));
  }
  if (path.some(Number.isNaN) || ends.some(Number.isNaN)) throw new Error(`${id}: conta quebrada`);

  const bytes = (a: ArrayBufferView) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
  const chunks: Record<string, Buffer> = {
    main: bytes(path),
    depth: bytes(Float32Array.from(clip.time)),
    faces: bytes(faces),
  };
  if (ends.length) chunks.mainParts = bytes(Float32Array.from(ends));
  let at = 0;
  const layout = Object.fromEntries(
    Object.entries(chunks).map(([key, b]) => [key, [(at += b.length) - b.length, b.length]]),
  ) as Record<string, [number, number]>;
  const still = (clip.fixed ?? []).map((p) => [...p.look, ...p.ends]);
  const round = (n: number) => Math.round(n * 1e4) / 1e4;
  const header = {
    layout,
    counts,
    colors: counts.map((_, i) => (i === 0 ? 0xbdc6c7 : i === 1 ? 0xff4038 : 0xf78360)),
    rig,
    fps: FPS,
    share: clip.muscles.map(([, share]) => share),
    path: "main",
    time: "depth",
    prop: clip.prop,
    propJoints: clip.prop && ["gripL", "gripR"],
    parts: ends.length || still.length ? [...looks, ...still.map((p) => p.map(round))] : undefined,
    shadows: [[0, 0, 0.836, 0.163], ...clip.ground.map(([x, z]) => [x, z, 0.218, 0.201])],
    camera: { center: [0, 0, 0], from: clip.from, width: 1, height: 1 } as object,
  };
  const file = () => pack(header, Buffer.concat(Object.values(chunks)), Object.keys(chunks));
  const draft = file();
  const skin = new Skin(
    readAsset<ClipHeader>(
      draft.buffer.slice(draft.byteOffset, draft.byteOffset + draft.length) as ArrayBuffer,
    ),
    { bones, mesh },
  );
  header.camera = frameCamera(skin, clip.from, still, looks);
  const packed = gzipSync(file(), { level: 9 });
  await writeFile(`${BASE}/clips/${id}-${sex}.gz`, packed);
  console.log(`${id}-${sex}: ${clip.keys} poses, ${(packed.length / 1e3).toFixed(0)} kB`);
}

const asked = process.argv.slice(2);
for (const id of asked.length ? asked : OWN_IDS)
  for (const sex of ["male", "female"] as const) await build(id, sex);

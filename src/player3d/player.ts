// Toca um exercício em 3D num canvas. Adaptado de talktofit-3d-exercises,
// Copyright (c) 2026 Mustafa Cihat Aykaş, licença MIT (public/exercicios/3d/LICENSE.txt).
// Este arquivo traz o three.js junto: importe só sob demanda (src/components/Exercise3D.tsx).
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { type Body, modelFile } from "@/domain/models3d";
import { type Asset, type Framing, type Header, loadClip, loadEquipment, loadRig } from "./asset";
import { Skin } from "./skin";

const FOV = 6;
const STEEL = [0xd4dcde, 0xbac1c2];

type Loaded = {
  skin: Skin;
  group: THREE.Group;
  body: THREE.BufferGeometry;
  props: [joint: number | null, object: THREE.Object3D][];
  parts: THREE.Mesh[];
};

export class ExercisePlayer {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  private readonly controls: OrbitControls;
  private readonly size: ResizeObserver;
  private readonly tint: { value: THREE.Color };
  private readonly request = new AbortController();
  private loaded: Loaded | null = null;
  private framing: Framing | null = null;
  private raf = 0;
  private last = 0;
  private clock = 0;
  private running = false;
  /** Algo mudou desde o último desenho: o quadro, o giro ou o tamanho. */
  private stale = false;
  speed = 1;

  /** `accent`: cor dos músculos que trabalham. */
  constructor(
    readonly canvas: HTMLCanvasElement,
    accent: string,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    this.tint = { value: new THREE.Color(accent) };
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c3cf, 1.5));
    for (const [strength, x, y, z] of [
      [2.1, -2.5, 5, 3.5],
      [0.9, 2, 2, -3],
      [0.5, 1, 0, 2],
    ]) {
      const light = new THREE.DirectionalLight(0xffffff, strength);
      light.position.set(x, y, z);
      this.scene.add(light);
    }
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enablePan = false;
    this.controls.enableZoom = false;
    // Arrastar de lado gira o modelo; para cima e para baixo continua rolando a folha.
    canvas.style.touchAction = "pan-y";
    this.controls.addEventListener("change", () => {
      this.stale = true;
      this.wake();
    });
    this.size = new ResizeObserver(() => this.resize());
    this.size.observe(canvas);
  }

  get playing() {
    return this.running;
  }

  /** Baixa e mostra o primeiro quadro, parado. false: foi fechado antes de terminar. */
  async load(id: string, sex: Body): Promise<boolean> {
    const { signal } = this.request;
    const clip = await loadClip(id, sex, signal);
    const { rig, prop, stationary, parts, shadows, camera } = clip.header;
    const [figureRig, moving, fixed, texture] = await Promise.all([
      loadRig(rig),
      prop ? loadEquipment(prop) : null,
      stationary ? loadEquipment(stationary) : null,
      new THREE.TextureLoader().loadAsync(modelFile.skin(sex)),
    ]);
    if (signal.aborted) {
      texture.dispose();
      return false;
    }
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false; // os corpos contam a altura da imagem a partir do topo
    texture.anisotropy = 4;

    const skin = new Skin(clip, figureRig);
    const group = new THREE.Group();
    const body = new THREE.BufferGeometry();
    const count = skin.weld.length;
    for (const [name, size] of [
      ["position", 3],
      ["normal", 3],
      ["paint", 1],
    ] as const)
      body.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * size), size));
    body.setAttribute(
      "uv",
      new THREE.BufferAttribute(figureRig.mesh.array("uv", Uint16Array), 2, true),
    );
    body.setIndex(new THREE.BufferAttribute(skin.indices, 1));
    const figure = new THREE.Mesh(body, this.skinMaterial(texture));
    figure.frustumCulled = false;
    group.add(figure);

    if (fixed) group.add(equipmentMesh(fixed));
    const props: Loaded["props"] = [];
    if (moving) {
      const mesh = equipmentMesh(moving);
      const joints = skin.propJoints.length ? skin.propJoints : [null];
      joints.forEach((joint, i) => props.push([joint, i ? mesh.clone() : mesh]));
      group.add(...props.map(([, object]) => object));
    }
    const movingParts: THREE.Mesh[] = [];
    for (const part of parts ?? []) {
      const mesh = primitive(part);
      group.add(mesh);
      if (part.length === 4) movingParts.push(mesh);
      else stretch(mesh, part, 4);
    }
    if (shadows) group.add(floor(shadows));
    this.scene.add(group);
    this.loaded = { skin, group, body, props, parts: movingParts };

    const weights = muscleWeights(skin, clip.header.share);
    const paint = body.getAttribute("paint") as THREE.BufferAttribute;
    skin.weld.forEach((id, i) => paint.setX(i, weights[id]));
    this.framing = camera;
    this.resize();
    this.draw();
    this.renderer.render(this.scene, this.camera);
    return true;
  }

  play() {
    this.running = true;
    this.wake();
  }

  pause() {
    this.running = false;
  }

  /** Para num ponto do movimento, de 0 a 1 (usado nas capas). */
  seek(at: number) {
    if (!this.loaded) return;
    this.clock = Math.min(at, 0.999) * this.loaded.skin.frames;
    this.draw();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.request.abort();
    cancelAnimationFrame(this.raf);
    this.size.disconnect();
    this.controls.dispose();
    this.loaded?.group.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      for (const material of [object.material].flat() as THREE.Material[]) {
        if ("map" in material) (material.map as THREE.Texture | null)?.dispose();
        material.dispose();
      }
    });
    this.loaded = null;
    this.renderer.dispose();
    // Sem isto o navegador só solta a placa de vídeo na coleta de lixo, e há um limite de telas 3D.
    this.renderer.forceContextLoss();
  }

  private skinMaterial(map: THREE.Texture) {
    const material = new THREE.MeshStandardMaterial({
      map,
      color: 0xcad5e1,
      roughness: 0.6,
      side: THREE.DoubleSide,
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.paintTint = this.tint;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute float paint;\nvarying float vPaint;",
        )
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPaint = paint;");
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying float vPaint;\nuniform vec3 paintTint;",
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          float mark = smoothstep(0.0, 1.0, clamp(vPaint, 0.0, 1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, paintTint, 0.8 * mark);`,
        );
    };
    return material;
  }

  private draw() {
    if (!this.loaded) return;
    const { skin, body, props, parts } = this.loaded;
    skin.pose(Math.floor(this.clock));
    const position = body.getAttribute("position").array as Float32Array;
    const normal = body.getAttribute("normal").array as Float32Array;
    for (let i = 0; i < skin.weld.length; i++) {
      const k = 3 * skin.weld[i];
      for (let c = 0; c < 3; c++) {
        position[3 * i + c] = skin.points[k + c];
        normal[3 * i + c] = skin.normals[k + c];
      }
    }
    body.getAttribute("position").needsUpdate = true;
    body.getAttribute("normal").needsUpdate = true;
    for (const [joint, object] of props) {
      if (joint === null) object.position.copy(skin.bar);
      else skin.hold(joint, object.position, object.quaternion);
    }
    parts.forEach((part, i) => stretch(part, skin.ends, 6 * i));
  }

  private wake() {
    this.raf ||= requestAnimationFrame((time) => this.tick(time));
  }

  private tick(time: number) {
    this.raf = 0;
    // Voltar de outra aba não pode pular o movimento.
    const dt = Math.min(1 / 12, this.last ? (time - this.last) / 1000 : 0);
    this.last = time;
    if (!this.loaded) return;
    const { skin } = this.loaded;
    if (this.running) {
      const before = Math.floor(this.clock);
      this.clock = (this.clock + dt * skin.clip.header.fps * this.speed) % skin.frames;
      if (before !== Math.floor(this.clock)) {
        this.draw();
        this.stale = true;
      }
    }
    if (this.stale) this.renderer.render(this.scene, this.camera);
    this.stale = false;
    if (this.running) this.wake();
    else this.last = 0;
  }

  /** Enquadra o exercício inteiro, sem perder o giro que a pessoa já deu. */
  private resize() {
    const { clientWidth, clientHeight } = this.canvas;
    if (!clientWidth || !clientHeight) return;
    this.renderer.setSize(clientWidth, clientHeight, false);
    this.camera.aspect = clientWidth / clientHeight;
    this.camera.updateProjectionMatrix();
    if (!this.framing) return;
    const { center, from, height, width } = this.framing;
    const target = new THREE.Vector3(...center);
    const turned = this.camera.position.lengthSq() > 0;
    const direction = turned
      ? this.camera.position.clone().sub(this.controls.target)
      : new THREE.Vector3(...from);
    const tall = Math.max(height, width / this.camera.aspect);
    const distance = tall / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    this.controls.target.copy(target);
    this.camera.position.copy(target).addScaledVector(direction.normalize(), distance);
    this.camera.lookAt(target);
    this.stale = true;
    this.wake();
  }
}

/** Quanto cada ponto da pele leva da cor do músculo, de 0 a 1, com a borda suavizada. */
function muscleWeights(skin: Skin, shares: number[]) {
  const { triangles } = skin;
  const count = skin.points.length / 3;
  const weights = new Float32Array(count);
  const part = new Float32Array(count);
  let start = 0;
  skin.clip.header.counts.forEach((size, group) => {
    const t = group > 0 ? Math.min(1, Math.max(0, shares[group - 1] ?? 0)) : 0;
    // O desenho usa smoothstep para esmaecer; isto é o inverso dele.
    const level = t === 0 ? 0 : 0.5 - Math.sin(Math.asin(1 - 2 * t) / 3);
    for (let i = start; i < start + size; i++) {
      weights[triangles[i]] += level;
      part[triangles[i]]++;
    }
    start += size;
  });
  for (let i = 0; i < count; i++) {
    part[i] = 1 / Math.max(1, part[i]);
    weights[i] *= part[i];
  }
  // Espalha só ao longo da pele: a mão apoiada no peito não pega a cor dele.
  const next = new Float32Array(count);
  for (let pass = 0; pass < 6; pass++) {
    for (let i = 0; i < triangles.length; i += 3) {
      const sum =
        (weights[triangles[i]] + weights[triangles[i + 1]] + weights[triangles[i + 2]]) / 3;
      for (let j = 0; j < 3; j++) next[triangles[i + j]] += sum;
    }
    for (let i = 0; i < count; i++) weights[i] = next[i] * part[i];
    next.fill(0);
  }
  return weights;
}

function equipmentMesh(asset: Asset<Header>) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(asset.floats("positions"), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(asset.floats("normals"), 3));
  geometry.setIndex(new THREE.BufferAttribute(asset.array("indices", Uint16Array), 1));
  let start = 0;
  const materials = asset.header.colors.map((color, i) => {
    geometry.addGroup(start, asset.header.counts[i], i);
    start += asset.header.counts[i];
    return new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide });
  });
  return new THREE.Mesh(geometry, materials);
}

/** Bancos, elásticos e máquinas são feitos de cilindros, caixas e bolas. */
function primitive([shape, width, depth, color]: number[]) {
  const geometry =
    shape === 0
      ? new THREE.CylinderGeometry(0.5, 0.5, 1, 24)
      : shape === 1
        ? new THREE.BoxGeometry()
        : new THREE.SphereGeometry(0.5, 24, 16);
  const roughness = STEEL.includes(color) ? 0.35 : 0.72;
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness }));
  mesh.scale.set(width, 1, depth);
  return mesh;
}

const up = new THREE.Vector3(0, 1, 0);
const head = new THREE.Vector3();
const tail = new THREE.Vector3();

/** Estica a peça entre as duas pontas. */
function stretch(mesh: THREE.Mesh, ends: ArrayLike<number>, at: number) {
  tail.set(ends[at], ends[at + 1], ends[at + 2]);
  head.set(ends[at + 3], ends[at + 4], ends[at + 5]);
  const length = tail.distanceTo(head);
  mesh.visible = length > 0.0001;
  if (!mesh.visible) return;
  mesh.position.lerpVectors(tail, head, 0.5);
  mesh.scale.y = length;
  mesh.quaternion.setFromUnitVectors(up, head.sub(tail).divideScalar(length));
}

/** Sombras suaves no chão: [x, z, raio, força]. */
function floor(spots: [number, number, number, number][]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d");
  for (const [x, z, radius, opacity] of ctx ? spots : []) {
    const [cx, cy, r] = [(x + 1.25) * 204.8, (z + 1.25) * 204.8, radius * 204.8];
    const fade = ctx!.createRadialGradient(cx, cy, 0, cx, cy, r);
    fade.addColorStop(0, `rgba(0, 0, 0, ${opacity})`);
    fade.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx!.fillStyle = fade;
    ctx!.fillRect(0, 0, 512, 512);
  }
  const map = new THREE.CanvasTexture(canvas);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 2.5),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

// The projector: opens a hologram over its object, folds it back, and frees everything it used.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  type Camera,
  DoubleSide,
  Group,
  type IUniform,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  type Scene,
  ShaderMaterial,
  Color,
  Vector3,
  type WebGLRenderer,
} from "three";
import { type Story, storyOf } from "../../content/holograms";
import type { Slug } from "../../content/projects";
import { cueAt } from "../../state/holo";
import type { WorkspaceState } from "../../state/store";
import type { Thing } from "../interact";
import { clamp, damp, smootherstep } from "../math";
import { createKit, type HoloScene, type SceneFactory, type Shared } from "./kit";

/** Loaded when the object is hovered or opened. */
const LOAD: Partial<Record<Slug, () => Promise<{ default: SceneFactory }>>> = {
  agentwarden: () => import("./scenes/agentwarden"),
};

/** From the centre of the item's face (build.py) down to the shelf, and from the shelf up to the scene's floor. */
const SHELF = 0.44;
const FLOOR = 0.315;
const SOURCE = 0.2;
const HEIGHT = 0.56;
const BUILD = 1;
const FOLD = 0.6;
/** the room keeps this much of its light behind a hologram */
const DARK = 0.028;

const POINTS = 1600;
const dots = {
  vertexShader: /* glsl */ `
    attribute vec3 seed;
    uniform float uBuild, uGhost, uTime, uPixel;
    varying float vA;
    void main() {
      float t = clamp((uBuild - seed.x * 0.35) / 0.65, 0.0, 1.0);
      t = t * t * (3.0 - 2.0 * t);
      vec3 from = vec3((seed.y - 0.5) * 0.09, ${(SOURCE - FLOOR).toFixed(3)}, -0.12 + (seed.z - 0.5) * 0.06);
      vec3 p = mix(from, position, t);
      float swirl = (1.0 - t) * t * 0.35;
      p.x += sin(seed.y * 40.0 + uTime * 3.0) * swirl * 0.3;
      p.z += cos(seed.z * 40.0 + uTime * 3.0) * swirl * 0.3;
      vA = step(0.99, uGhost) * smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.86, 1.0, uBuild));
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = vA > 0.0 ? uPixel * (0.6 + seed.z) / -mv.z : 0.0;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uTone;
    varying float vA;
    void main() {
      float r = length(gl_PointCoord - 0.5) * 2.0;
      gl_FragColor = vec4(uTone, vA * (1.0 - r) * 0.9);
      #include <colorspace_fragment>
    }`,
};
const motes = {
  vertexShader: /* glsl */ `
    attribute vec3 seed;
    uniform float uBuild, uGhost, uTime, uPixel;
    varying float vA;
    void main() {
      float h = fract(seed.x + uTime * (0.03 + 0.03 * seed.z));
      float a = seed.y * 6.2831853 + uTime * 0.12;
      float r = mix(0.05, 0.40, h) * sqrt(seed.z);
      vec3 p = vec3(cos(a) * r, ${(SOURCE - FLOOR).toFixed(3)} + h * 0.6, sin(a) * r * 0.55 - 0.12 * (1.0 - h));
      vA = step(0.99, uGhost) * uBuild * sin(h * 3.14159) * 0.55;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = uPixel * (0.35 + 0.5 * seed.z) / -mv.z;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: dots.fragmentShader,
};
const cone = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uTone; uniform float uBuild, uGhost, uTime;
    varying vec2 vUv;
    void main() {
      float ray = 0.75 + 0.25 * sin(vUv.x * 75.0 + uTime * 0.7) * sin(vUv.x * 31.0 - uTime * 0.4);
      float a = (1.0 - vUv.y) * (1.0 - vUv.y) * 0.30 * ray * smoothstep(vUv.y, vUv.y + 0.4, uBuild * 1.5);
      gl_FragColor = vec4(uTone, a * uGhost);
      #include <colorspace_fragment>
    }`,
};

const BEAM = new Color(0x7cc8ff);

/** From the object's top to the rim of the disc: narrow and a little behind at the bottom. */
function coneGeometry() {
  const n = 48;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    position.push(Math.cos(a) * 0.05, SOURCE - FLOOR, Math.sin(a) * 0.05 - 0.12, Math.cos(a) * 0.36, 0.01, Math.sin(a) * 0.24);
    uv.push(i / n, 0, i / n, 1);
    if (i < n) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  return g.setIndex(index);
}

const seeds = (n: number) => new BufferAttribute(new Float32Array(n * 3).map(() => Math.random()), 3);

/** Points spread evenly over what the scene shows, in the space of `frame`. */
function sample(frame: Group, root: Group) {
  const corners: Vector3[] = [];
  const area: number[] = [0];
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  frame.updateWorldMatrix(true, true);
  const inverse = frame.matrixWorld.clone().invert();
  root.traverseVisible((o) => {
    if (!(o instanceof Mesh) || !o.geometry.attributes.glow) return;
    const p = o.geometry.attributes.position as BufferAttribute;
    const m = inverse.clone().multiply(o.matrixWorld);
    // every third triangle is plenty
    for (let i = 0; i + 2 < p.count; i += 9) {
      const tri = [a, b, c].map((v, k) => v.fromBufferAttribute(p, i + k).applyMatrix4(m).clone());
      corners.push(...tri);
      area.push(area.at(-1)! + tri[1].clone().sub(tri[0]).cross(tri[2].clone().sub(tri[0])).length());
    }
  });
  const out = new Float32Array(POINTS * 3);
  for (let i = 0; i < POINTS && corners.length; i++) {
    const at = Math.random() * area.at(-1)!;
    let lo = 0;
    let hi = area.length - 2;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (area[mid + 1] < at) lo = mid + 1;
      else hi = mid;
    }
    let u = Math.random();
    let v = Math.random();
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    a.copy(corners[lo * 3]).multiplyScalar(1 - u - v).addScaledVector(corners[lo * 3 + 1], u).addScaledVector(corners[lo * 3 + 2], v).toArray(out, i * 3);
  }
  return new BufferAttribute(out, 3);
}

interface Projection {
  id: string;
  story: Story;
  scene: HoloScene;
  group: Group;
  mode: "preview" | "open" | "closing";
  uniforms: Shared & { uPixel: { value: number } };
  build: number;
  /** changes the size and the place between the faint preview and the full scene */
  resize(preview: boolean): void;
  turn(yaw: number, pitch: number): void;
  dispose(): void;
}

function project(id: string, story: Story, factory: SceneFactory, thing: Thing): Projection {
  const uniforms = { uTime: { value: 0 }, uBuild: { value: 0 }, uGhost: { value: 1 }, uBase: { value: 0 }, uSpan: { value: HEIGHT }, uPixel: { value: 8 } };
  const { uPixel, ...shared } = uniforms;
  const kit = createKit(shared);
  const scene = factory(kit);
  const group = new Group();
  const tilt = new Group();
  tilt.add(kit.root);
  group.add(tilt);
  const disc = kit.light(new PlaneGeometry(0.86, 0.6), "blue", "disc", 0.55);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = -0.001;

  const extra = (shader: { vertexShader: string; fragmentShader: string }) =>
    kit.own(
      new ShaderMaterial({ ...shader, uniforms: { ...uniforms, uTone: { value: BEAM } } as Record<string, IUniform>, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }),
    );
  const light = new Mesh(kit.own(coneGeometry()), extra(cone));
  light.renderOrder = 1;
  // the points gather into what the first step shows; the preview then shows the whole cast
  scene.update({ ...cueAt(story), step: story.steps[0], index: 0, s: 0 });
  const cloud = new Points(kit.own(new BufferGeometry()), extra(dots));
  cloud.geometry.setAttribute("position", sample(group, kit.root));
  cloud.geometry.setAttribute("seed", seeds(POINTS));
  const dust = new Points(kit.own(new BufferGeometry()), extra(motes));
  dust.geometry.setAttribute("position", new BufferAttribute(new Float32Array(90 * 3), 3));
  dust.geometry.setAttribute("seed", seeds(90));
  for (const o of [light, cloud, dust]) {
    o.frustumCulled = false;
    group.add(o);
  }
  const [yaw0, pitch0] = scene.angle ?? [-0.2, 0.22];
  const shelf = thing.face.p.y - SHELF;
  const p: Projection = {
    id,
    story,
    scene,
    group,
    mode: "preview",
    uniforms,
    build: 0,
    resize(preview) {
      const k = preview ? 0.42 : 1;
      group.scale.setScalar(k);
      group.position.set(thing.face.p.x, shelf + (preview ? 0.23 : FLOOR), thing.face.p.z);
      light.visible = !preview;
      uniforms.uBase.value = group.position.y;
      uniforms.uSpan.value = HEIGHT * k;
    },
    turn(yaw, pitch) {
      tilt.rotation.set(pitch0 + pitch, yaw0 + yaw, 0);
    },
    dispose() {
      group.removeFromParent();
      kit.dispose();
    },
  };
  // light hangs in front of everything: furniture near the visitor must not cut into the scene
  const front = new Mesh(kit.own(new PlaneGeometry(0.001, 0.001)), kit.own(new MeshBasicMaterial({ colorWrite: false, depthWrite: false })));
  front.frustumCulled = false;
  front.renderOrder = -1;
  front.onBeforeRender = (renderer) => {
    if (p.mode !== "preview") renderer.clearDepth();
  };
  group.add(front);
  group.traverse((o) => {
    if (o instanceof Group) o.renderOrder = 5; // three sorts by the nearest group first
  });
  p.turn(0, 0);
  p.resize(true);
  scene.update({ ...cueAt(story), step: story.steps[1], index: 1, s: 30, d: 40 });
  return p;
}

export function createStage(
  things: Map<string, Thing>,
  into: Scene,
  renderer: WebGLRenderer,
  camera: Camera,
  uDim: IUniform<number>,
  invalidate: () => void,
) {
  const factories = new Map<string, SceneFactory>();
  const asked = new Set<string>();
  const live = new Map<string, Projection>();
  let dead = false;
  let dark = 0;
  let clock = 0;
  let waited = 0;
  let spin = [0, 0];
  let held = false;
  let last: string | null = null;

  const load = (id: string) => {
    const story = storyOf(id);
    const get = story && LOAD[story.slug];
    if (!get || asked.has(id)) return;
    asked.add(id);
    get().then(
      (m) => {
        factories.set(id, m.default);
        if (!dead) invalidate();
      },
      () => asked.delete(id), // offline: the next hover or click tries again
    );
  };
  const make = (id: string) => {
    const factory = factories.get(id);
    const thing = things.get(id);
    if (!factory || !thing) return load(id);
    const p = project(id, storyOf(id)!, factory, thing);
    into.add(p.group);
    live.set(id, p);
    return p;
  };

  // one of every material, compiled ahead and kept, so that opening a hologram never waits for a shader
  let warm: Group | null = null;
  let warmOff: (() => void) | null = null;
  const prepare = async () => {
    const kit = createKit({ uTime: { value: 0 }, uBuild: { value: 1 }, uGhost: { value: 1 }, uBase: { value: 0 }, uSpan: { value: 1 } });
    warm = new Group();
    warm.add(kit.root);
    kit.solid(new PlaneGeometry(0.01, 0.01), "blue", { edges: true });
    for (const look of ["plain", "glass", "beam", "path", "disc"] as const) kit.light(new PlaneGeometry(0.01, 0.01), "blue", look);
    kit.label("a", { icon: "check" });
    for (const s of [dots, motes]) {
      const g = kit.own(new BufferGeometry());
      g.setAttribute("position", new BufferAttribute(new Float32Array(3), 3));
      g.setAttribute("seed", seeds(1));
      warm.add(new Points(g, kit.own(new ShaderMaterial({ ...s, uniforms: { uTone: { value: BEAM } }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }))));
    }
    warm.add(new Mesh(kit.own(new PlaneGeometry(0.01, 0.01)), kit.own(new ShaderMaterial({ ...cone, uniforms: { uTone: { value: BEAM } }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }))));
    warmOff = kit.dispose;
    await renderer.compileAsync(warm, camera, into);
  };

  return {
    prepare,
    /** A finger or the mouse turns the scene a little; let go, and it eases back to its best angle. */
    drag(dx: number, dy: number) {
      held = true;
      spin = [clamp(spin[0] + dx * 0.006, -0.75, 0.75), clamp(spin[1] + dy * 0.004, -0.2, 0.42)];
    },
    release() {
      held = false;
    },
    /** 0..1: how far the object of `id` is lit as a projector */
    lit: (id: string) => live.get(id)?.mode === "open" ? 1 : 0,
    /** the step the picture shows, for the tests */
    shown: () => last,
    get live() {
      return live.size;
    },
    /** `ready`: the scene stands, so the clock may run. */
    update(state: WorkspaceState, dt: number, reduced: boolean, height: number, pixelRatio: number) {
      const open = storyOf(state.focus) ? state.focus : null;
      const hovered = !open && !state.focus && storyOf(state.hovered) ? state.hovered : null;
      let moving = false;
      clock += state.holoPlaying || !open ? dt : 0;
      waited = open ? waited + dt : 0;

      for (const id of [open, hovered]) if (id && !live.has(id) && (id === hovered || state.camera === "focused" || waited > 0.55)) make(id);
      if (open) load(open);

      const goal = open ? 1 : 0;
      if (dark !== goal) {
        dark = reduced ? goal : damp(dark, goal, dt, open ? 4 : 6);
        uDim.value = 1 - (1 - DARK) * smootherstep(dark);
        moving = true;
      }
      if (!held && (spin[0] || spin[1])) {
        spin = [damp(spin[0], 0, dt, 3), damp(spin[1], 0, dt, 3)];
        moving = true;
      }

      last = null;
      for (const p of [...live.values()]) {
        const mode = p.id === open ? "open" : p.id === hovered ? "preview" : p.mode === "open" ? "closing" : p.mode === "closing" ? "closing" : null;
        if (!mode || (mode === "closing" && (reduced || p.build <= 0))) {
          p.dispose();
          live.delete(p.id);
          moving = true;
          continue;
        }
        if (mode === "open" && p.mode !== "open") {
          // wait for the camera to be on its way, so that the visitor sees it unfold
          if (!reduced && waited < 0.55 && state.camera !== "focused") {
            p.group.visible = false;
            moving = true;
            continue;
          }
          p.group.visible = true;
          if (p.mode === "preview") p.build = 0;
          p.resize(false);
        }
        if (mode === "preview" && p.mode !== "preview") p.resize(true);
        p.mode = mode;
        const u = p.uniforms;
        if (mode === "preview") {
          p.build = reduced ? 1 : Math.min(1, p.build + dt / 0.5);
          // a slow, uneven shimmer, far below three flashes a second
          u.uGhost.value = reduced ? 0.5 : 0.62 + 0.08 * Math.sin(clock * 5) + 0.05 * Math.sin(clock * 8.3);
          p.turn(reduced ? 0 : 0.3 * Math.sin(clock * 0.9), 0);
          moving ||= !reduced;
        } else {
          u.uGhost.value = 1.01;
          const to = mode === "open" ? 1 : 0;
          if (p.build !== to) {
            p.build = reduced ? to : clamp(p.build + (to ? dt / BUILD : -dt / FOLD), 0, 1);
            moving = true;
          }
          if (mode === "open") {
            const cue = cueAt(p.story);
            p.scene.update(cue);
            last = cue.step.id;
          }
          const sway = reduced ? 0 : 0.05 * Math.sin(clock * 0.35);
          p.turn(sway + spin[0], spin[1]);
        }
        u.uBuild.value = p.build;
        u.uTime.value = clock % 1000;
        u.uPixel.value = (height * pixelRatio) / 170;
      }
      const p = open ? live.get(open) : undefined;
      return { moving, ready: !!p && p.mode === "open" && p.build === 1 };
    },
    dispose() {
      dead = true;
      for (const p of live.values()) p.dispose();
      live.clear();
      warmOff?.();
    },
  };
}
export type Stage = ReturnType<typeof createStage>;

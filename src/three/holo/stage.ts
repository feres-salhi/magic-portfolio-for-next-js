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
  type Object3D,
  PlaneGeometry,
  Points,
  type Scene,
  ShaderMaterial,
  Color,
  Vector2,
  Vector3,
  type WebGLRenderer,
} from "three";
import { type Story, storyOf } from "../../content/holograms";
import { LOAD } from "./scenes";
import { cueAt } from "../../state/holo";
import type { WorkspaceState } from "../../state/store";
import type { Thing } from "../interact";
import { clamp, damp, smootherstep } from "../math";
import { createKit, FORTRESS, type HoloScene, type SceneModule, type Shared, type World } from "./kit";

/** From the centre of the item's face (build.py) down to the shelf, and from the shelf up to the scene's floor. */
const SHELF = 0.41;
const FLOOR = 0.285;
const SOURCE = 0.2;
const HEIGHT = 0.56;
const BUILD = 1;
const FOLD = 0.6;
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

/** Fills the window behind the scene, in the world's own dark colours. The room is black by then, so it only adds light. */
const backdrop = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 1.0, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uNear, uFar; uniform float uShow;
    varying vec2 vUv;
    void main() {
      vec3 c = mix(uNear, uFar, smoothstep(0.0, 0.85, length((vUv - vec2(0.56, 0.52)) * vec2(1.25, 1.0))));
      float n = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
      gl_FragColor = vec4(c, uShow);
      #include <colorspace_fragment>
      gl_FragColor.rgb += (n - 0.5) / 255.0;
    }`,
};

/** From the object's top to the rim of the disc: narrow and a little behind at the bottom. */
function coneGeometry([x, z, n]: readonly [number, number, number]) {
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n + (n < 12 ? 0.5 / n : 0)) * Math.PI * 2;
    position.push(Math.cos(a) * 0.05, SOURCE - FLOOR, Math.sin(a) * 0.05 - 0.12, Math.cos(a) * x, 0.01, Math.sin(a) * z);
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
function sample(frame: Group, root: Group, n: number) {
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
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n && corners.length; i++) {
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
  uniforms: Shared;
  world: World;
  show: { value: number };
  build: number;
  /** parts not drawn yet: they go to the graphics card a few per frame, before the scene unfolds */
  waiting: Object3D[];
  /** build() has been told that the scene stands */
  settled: boolean;
  /** changes the size and the place between the faint preview and the full scene */
  resize(preview: boolean): void;
  turn(yaw: number, pitch: number): void;
  dispose(): void;
}

function project(id: string, story: Story, { default: factory, world }: SceneModule, thing: Thing, detail: number): Projection {
  const uniforms = { uTime: { value: 0 }, uBuild: { value: 0 }, uGhost: { value: 1 }, uBase: { value: 0 }, uSpan: { value: HEIGHT }, uPixel: { value: 8 }, uMid: { value: new Vector2(thing.face.p.x, thing.face.p.z) } };
  const kit = createKit(uniforms, world, detail);
  const beam = new Color(world.beam);
  const scene = factory(kit);
  const group = new Group();
  const tilt = new Group();
  tilt.add(kit.root);
  group.add(tilt);

  const extra = (shader: { vertexShader: string; fragmentShader: string }) =>
    kit.own(
      new ShaderMaterial({ ...shader, uniforms: { ...uniforms, uTone: { value: beam } } as Record<string, IUniform>, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }),
    );
  const light = new Mesh(kit.own(coneGeometry(world.cone ?? [0.01, 0.01, 3])), extra(cone));
  light.renderOrder = 1;
  // the points gather into what the first step shows; the preview then shows the whole cast
  scene.update({ ...cueAt(story), step: story.steps[0], index: 0, s: 0 });
  scene.build?.(1, false);
  const cloud = new Points(kit.own(new BufferGeometry()), extra(dots));
  const grains = world.gather ? Math.round(POINTS * detail) : 1;
  cloud.geometry.setAttribute("position", sample(group, kit.root, grains));
  cloud.geometry.setAttribute("seed", seeds(grains));
  cloud.visible = world.gather;
  const motesN = Math.max(1, Math.round(90 * world.dust * detail));
  const dust = new Points(kit.own(new BufferGeometry()), extra(motes));
  dust.geometry.setAttribute("position", new BufferAttribute(new Float32Array(motesN * 3), 3));
  dust.geometry.setAttribute("seed", seeds(motesN));
  dust.visible = world.dust > 0;
  for (const o of [light, cloud, dust]) {
    o.frustumCulled = false;
    group.add(o);
  }
  const [yaw0, pitch0] = scene.angle ?? [-0.2, 0.22];
  const shelf = thing.face.p.y - SHELF;
  const show = { value: 0 };
  const behind = new Mesh(
    kit.own(new PlaneGeometry(2, 2)),
    // not `transparent`, so that it is drawn before the scene's own solid shapes
    kit.own(new ShaderMaterial({ ...backdrop, uniforms: { uNear: { value: new Color(world.back[0]) }, uFar: { value: new Color(world.back[1]) }, uShow: show }, depthTest: false, depthWrite: false, blending: AdditiveBlending })),
  );
  behind.frustumCulled = false;
  behind.renderOrder = -0.5;
  group.add(behind);
  const p: Projection = {
    id,
    story,
    scene,
    group,
    world,
    show,
    mode: "preview",
    uniforms,
    build: 0,
    waiting: [],
    settled: false,
    resize(preview) {
      const k = preview ? 0.42 : 1;
      group.scale.setScalar(k);
      group.position.set(thing.face.p.x, shelf + (preview ? 0.245 : FLOOR), thing.face.p.z);
      light.visible = !preview && !!world.cone;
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
  /** 0..1, see quality in index.ts */
  detail: () => number = () => 1,
) {
  const factories = new Map<string, SceneModule>();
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
    const get = story && LOAD[story.id];
    if (!get || asked.has(id)) return;
    asked.add(id);
    get().then(
      (m) => {
        factories.set(id, m);
        if (!dead) invalidate();
      },
      () => asked.delete(id), // offline: the next hover or click tries again
    );
  };
  const make = (id: string) => {
    const factory = factories.get(id);
    const thing = things.get(id);
    if (!factory || !thing) return load(id);
    const p = project(id, storyOf(id)!, factory, thing, detail());
    p.group.traverse((o) => {
      if (!("geometry" in o)) return;
      o.layers.disableAll();
      p.waiting.push(o);
    });
    into.add(p.group);
    live.set(id, p);
    return p;
  };

  // one of every material, compiled ahead and kept, so that opening a hologram never waits for a shader
  let warm: Group | null = null;
  let warmOff: (() => void) | null = null;
  const prepare = async () => {
    const kit = createKit({ uTime: { value: 0 }, uBuild: { value: 1 }, uGhost: { value: 1 }, uBase: { value: 0 }, uSpan: { value: 1 }, uPixel: { value: 1 }, uMid: { value: new Vector2() } }, FORTRESS);
    warm = new Group();
    warm.add(kit.root);
    kit.solid(new PlaneGeometry(0.01, 0.01), "blue", { edges: true });
    for (const look of ["plain", "glass", "beam", "path", "disc"] as const) kit.light(new PlaneGeometry(0.01, 0.01), "blue", look);
    kit.label("a", { icon: "check" });
    kit.lights(1).done();
    warm.add(new Mesh(kit.own(new PlaneGeometry(0.01, 0.01)), kit.own(new ShaderMaterial({ ...backdrop, uniforms: {}, depthTest: false, depthWrite: false, blending: AdditiveBlending }))));
    for (const s of [dots, motes]) {
      const g = kit.own(new BufferGeometry());
      g.setAttribute("position", new BufferAttribute(new Float32Array(3), 3));
      g.setAttribute("seed", seeds(1));
      warm.add(new Points(g, kit.own(new ShaderMaterial({ ...s, uniforms: { uTone: { value: new Color() } }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }))));
    }
    warm.add(new Mesh(kit.own(new PlaneGeometry(0.01, 0.01)), kit.own(new ShaderMaterial({ ...cone, uniforms: { uTone: { value: new Color() } }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }))));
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
        uDim.value = 1 - smootherstep(dark);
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
          p.settled = false;
          p.resize(false);
        }
        if (mode === "preview" && p.mode !== "preview") p.resize(true);
        p.mode = mode;
        const u = p.uniforms;
        const step = p.waiting.length ? 0 : dt;
        for (const o of p.waiting.splice(0, 8)) o.layers.set(0);
        moving ||= !step;
        if (mode === "preview") {
          p.build = reduced ? 1 : Math.min(1, p.build + step / 0.5);
          // a slow, uneven shimmer, far below three flashes a second
          u.uGhost.value = reduced ? 0.5 : 0.62 + 0.08 * Math.sin(clock * 5) + 0.05 * Math.sin(clock * 8.3);
          p.turn(reduced ? 0 : 0.3 * Math.sin(clock * 0.9), 0);
          moving ||= !reduced;
        } else {
          u.uGhost.value = 1.01;
          const to = mode === "open" ? 1 : 0;
          if (p.build !== to) {
            p.build = reduced ? to : clamp(p.build + (to ? step / BUILD : -dt / FOLD), 0, 1);
            moving = true;
          }
          if (mode === "open") {
            const cue = { ...cueAt(p.story), calm: reduced };
            p.scene.update(cue);
            last = cue.step.id;
          }
          if (p.build < 1 || !p.settled) p.scene.build?.(smootherstep(p.build), mode === "closing");
          p.settled = p.build === 1;
          p.show.value = mode === "open" ? smootherstep(dark) : p.build;
          const sway = reduced ? 0 : p.world.sway[0] * Math.sin(clock * p.world.sway[1]);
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

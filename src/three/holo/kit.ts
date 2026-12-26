// The visual language of all holograms: materials, small shapes and a family of figures, all built in code.
// Scene space: metres, floor at y = 0, about x -0.4..0.4, y 0..0.55, z -0.26..0.26.
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  EdgesGeometry,
  ExtrudeGeometry,
  Group,
  LineSegments,
  type Material,
  MathUtils,
  Matrix4,
  Mesh,
  type Object3D,
  Path,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  CatmullRomCurve3,
  Vector3,
  Euler,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Cue } from "../../state/holo";

/** blue = normal, orange = being checked, red = danger, green = safe or decided by a person, grey = unknown */
export const TONE = { blue: 0x3fa9ff, orange: 0xff9a2e, red: 0xff3b4e, green: 0x3ddc8c, grey: 0x8794a6, white: 0xcfe6ff } as const;
export type Tone = keyof typeof TONE;
export type Icon = "check" | "cross" | "question" | "eye" | "alert" | "lock" | "person" | "none";
type V3 = readonly [number, number, number];

// ---------------------------------------------------------------- time helpers for scenes
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** 0 before a, 1 after b, smooth between */
export const ramp = (s: number, a: number, b: number) => {
  const t = clamp01((s - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** rises at a, falls again at b */
export const during = (s: number, a: number, b: number, soft = 0.35) => ramp(s, a, a + soft) * (1 - ramp(s, b - soft, b));
/** a little overshoot, for things that pop up */
export const pop = (s: number, a: number, len = 0.45) => {
  const t = clamp01((s - a) / len);
  return t === 0 ? 0 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
};
export const mix = MathUtils.lerp;
const tmp = new Vector3();
/** Moves along a polyline of points with rounded timing. */
export function along(o: Object3D, u: number, ...points: V3[]) {
  const t = clamp01(u) * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(t));
  o.position.fromArray(points[i] as [number, number, number]).lerp(tmp.fromArray(points[i + 1] as [number, number, number]), t - i);
}

// ---------------------------------------------------------------- shapes
export interface Part {
  g: BufferGeometry;
  at?: V3;
  rot?: V3;
  /** 0 lit surface, 1 glows in its tone, above 1 towards white */
  glow?: number;
  /** surface colour, for the real objects on the shelf */
  c?: number;
}
export const parts = (...p: (Part | Part[])[]): Part[] => p.flat();
const matrix = new Matrix4();
/** One geometry out of many parts, so a figure costs few draw calls. */
export function fuse(parts: Part[]): BufferGeometry {
  const list = parts.map(({ g, at = [0, 0, 0], rot = [0, 0, 0], glow = 0, c: paint }) => {
    const c = g.index ? g.toNonIndexed() : g;
    if (c !== g) g.dispose();
    for (const name of Object.keys(c.attributes)) if (name !== "position" && name !== "normal") c.deleteAttribute(name);
    c.applyMatrix4(matrix.compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...rot)), new Vector3(1, 1, 1)));
    c.setAttribute("glow", new BufferAttribute(new Float32Array(c.attributes.position.count).fill(glow), 1));
    if (paint !== undefined) {
      const { r, g: green, b } = new Color(paint);
      const n = c.attributes.position.count;
      c.setAttribute("color", new BufferAttribute(new Float32Array(n * 3).map((_, i) => [r, green, b][i % 3]), 3));
    }
    return c;
  });
  const merged = mergeGeometries(list)!;
  for (const g of list) g.dispose();
  return merged;
}
export const rbox = (w: number, h: number, d: number, r = 0.006) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
export const cyl = (r: number, h: number, top = r, seg = 20) => new CylinderGeometry(top, r, h, seg);
export const ball = (r: number, seg = 18) => new SphereGeometry(r, seg, Math.ceil(seg * 0.66));
export const pill = (r: number, l: number) => new CapsuleGeometry(r, l, 5, 14);
export const ring = (r: number, t: number, arc = Math.PI * 2) => new TorusGeometry(r, t, 8, 36, arc);
/** A flat outline given depth; `draw` gets a Shape. Centred in z. */
export function slab(depth: number, draw: (s: Shape) => void) {
  const s = new Shape();
  draw(s);
  const g = new ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 14 });
  g.translate(0, 0, -depth / 2);
  return g;
}

// ---------------------------------------------------------------- shaders
/** Shared by every material: how far the scene has built itself, and the dithered "faint preview". */
const REVEAL = /* glsl */ `
  uniform float uTime, uBuild, uGhost, uBase, uSpan, uFade;
  varying vec3 vW;
  float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  float reveal() {
    float grain = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
    if (grain > uGhost * uFade) discard;
    float h = (vW.y - uBase) / uSpan;
    float edge = uBuild * 1.35 - h - hash(floor(vW * 260.0)) * 0.3;
    if (edge < 0.0) discard;
    return uBuild < 1.0 ? exp(-edge * 14.0) : 0.0;
  }`;
const BODY_VERT = /* glsl */ `
  attribute float glow;
  varying vec3 vW; varying vec3 vN; varying float vGlow;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    vGlow = glow;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const BODY_FRAG = /* glsl */ `
  ${REVEAL}
  uniform vec3 uTone; uniform float uGlow;
  varying vec3 vN; varying float vGlow;
  void main() {
    float fresh = reveal();
    vec3 n = normalize(gl_FrontFacing ? vN : -vN);
    vec3 v = normalize(cameraPosition - vW);
    float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.4);
    float light = 0.5 + 0.5 * dot(n, normalize(vec3(-0.35, 0.8, 0.55)));
    float scan = 0.93 + 0.07 * sin(vW.y * 1100.0 - uTime * 3.0);
    float g = vGlow + uGlow;
    vec3 c = uTone * (0.045 + 0.30 * light * light + 0.95 * rim) + vec3(0.7, 0.85, 1.0) * rim * 0.12;
    c = mix(c, uTone * 1.1 + vec3(0.12), clamp(g, 0.0, 1.0)) + vec3(0.8, 0.9, 1.0) * max(g - 1.0, 0.0);
    c += (uTone * 0.55 + 0.12) * step(uGhost, 0.99); // the preview has to show up against a lit wall
    gl_FragColor = vec4(c * scan + (uTone + 0.3) * fresh, 1.0);
    #include <colorspace_fragment>
  }`;
/** Additive light: edges, glass, beams, waves and paths. MODE picks the look. */
const LIGHT_VERT = /* glsl */ `
  varying vec3 vW; varying vec3 vN; varying vec2 vUv;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vUv = uv;
    vN = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const LIGHT_FRAG = /* glsl */ `
  ${REVEAL}
  uniform vec3 uTone; uniform float uAlpha, uFlow;
  varying vec3 vN; varying vec2 vUv;
  void main() {
    float fresh = reveal();
    float a = uAlpha;
    #if MODE == 1 // glass: only its edges and a sheen catch the light
      vec3 n = normalize(vN);
      float rim = 1.0 - abs(dot(n, normalize(cameraPosition - vW)));
      a *= 0.10 + 0.9 * pow(rim, 2.0) + 0.16 * smoothstep(0.03, 0.0, abs(fract(vUv.x * 0.8 + vUv.y * 0.7) - 0.45));
    #elif MODE == 2 // beam: bright at the source, gone at the end
      a *= vUv.y * vUv.y;
    #elif MODE == 3 // path: dashes that travel
      a *= 0.18 + 0.82 * smoothstep(0.42, 0.5, abs(fract(vUv.x * 14.0 - uFlow) - 0.5) + 0.12);
    #elif MODE == 4 // the projector's disc
      vec2 q = vUv - 0.5;
      float r = length(q) * 2.0;
      float t = atan(q.y, q.x) / 6.2831853;
      float w = fwidth(r);
      float lines = smoothstep(w * 1.5, 0.0, abs(r - 0.96)) + 0.45 * smoothstep(w * 1.5, 0.0, abs(r - 0.7));
      lines += step(0.89, r) * step(r, 0.935) * step(0.5, fract(t * 90.0 + uTime * 0.02)) * 0.4;
      a *= step(r, 1.0) * (lines + 0.10 * r * r);
    #endif
    gl_FragColor = vec4(uTone + 0.25 * fresh, a);
    #include <colorspace_fragment>
  }`;
/** Always faces the visitor, keeps its size in metres, and is drawn over the figures. */
const LABEL_VERT = /* glsl */ `
  uniform vec2 uSize;
  varying vec2 vUv; varying vec3 vW;
  void main() {
    vUv = uv;
    vW = modelMatrix[3].xyz;
    vec4 mv = viewMatrix * modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    mv.xy += position.xy * uSize * length(modelMatrix[0].xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const LABEL_FRAG = /* glsl */ `
  uniform sampler2D map; uniform float uBuild, uGhost, uFade;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(map, vUv);
    float a = c.a * uFade * smoothstep(0.8, 1.0, uBuild) * step(0.99, uGhost);
    if (a < 0.01) discard;
    gl_FragColor = vec4(c.rgb, a);
    #include <colorspace_fragment>
  }`;

export type Shared = Record<"uTime" | "uBuild" | "uGhost" | "uBase" | "uSpan", { value: number }>;

/** A mesh with a tone. `fade` dissolves it; at 0 it is not drawn at all. */
export interface Solid extends Mesh<BufferGeometry, ShaderMaterial> {
  tone(t: Tone, glow?: number): Solid;
  /** blend between two tones, for a change the eye can follow */
  shift(a: Tone, b: Tone, k: number, glow?: number): Solid;
  fade(v: number): Solid;
}
export interface Light extends Mesh<BufferGeometry, ShaderMaterial> {
  tone(t: Tone): Light;
  strength(v: number): Light;
  flow(v: number): Light;
}
export interface Label extends Mesh<BufferGeometry, ShaderMaterial> {
  set(text: string, tone?: Tone, icon?: Icon): Label;
  fade(v: number): Label;
}

const colours = Object.fromEntries(Object.entries(TONE).map(([k, v]) => [k, new Color(v)])) as Record<Tone, Color>;
const css = (t: Tone) => `#${TONE[t].toString(16).padStart(6, "0")}`;

export type Kit = ReturnType<typeof createKit>;
export interface HoloScene {
  /** Puts everything where it belongs at this moment. Must depend on the cue alone, so that any time can be shown. */
  update(cue: Cue): void;
  /** the best angle: yaw and pitch in radians */
  angle?: [number, number];
}
export type SceneFactory = (kit: Kit) => HoloScene;

export function createKit(shared: Shared) {
  const root = new Group();
  const disposables = new Set<{ dispose(): void }>();
  const own = <T extends { dispose(): void }>(d: T): T => {
    disposables.add(d);
    return d;
  };
  const add = <T extends Object3D>(o: T, parent: Object3D = root): T => {
    parent.add(o);
    return o;
  };

  /** Opaque and lit: people, robots, walls, files. `edges` adds luminous outlines. */
  function solid(parts: Part[] | BufferGeometry, tone: Tone = "blue", { parent = root as Object3D, edges = false } = {}): Solid {
    const geometry = own(Array.isArray(parts) ? fuse(parts) : fuse([{ g: parts }]));
    const material = own(
      new ShaderMaterial({
        uniforms: { ...shared, uTone: { value: new Color(TONE[tone]) }, uGlow: { value: 0 }, uFade: { value: 1 } },
        vertexShader: BODY_VERT,
        fragmentShader: BODY_FRAG,
        side: DoubleSide,
      }),
    );
    const mesh = new Mesh(geometry, material) as Solid;
    const u = material.uniforms;
    let outline: LineSegments | undefined;
    if (edges) {
      const g = own(new EdgesGeometry(geometry, 35));
      const m = light0(tone, 0, 0.55);
      m.uniforms.uTone = u.uTone;
      m.uniforms.uFade = u.uFade;
      outline = new LineSegments(g, m);
      mesh.add(outline);
    }
    mesh.tone = (t, glow = 0) => {
      u.uTone.value.copy(colours[t]);
      u.uGlow.value = glow;
      return mesh;
    };
    mesh.shift = (a, b, k, glow = 0) => {
      u.uTone.value.lerpColors(colours[a], colours[b], clamp01(k));
      u.uGlow.value = glow;
      return mesh;
    };
    mesh.fade = (v) => {
      u.uFade.value = v >= 0.995 ? 1.01 : v;
      mesh.visible = v > 0.01;
      return mesh;
    };
    mesh.fade(1);
    return add(mesh, parent);
  }

  const light0 = (tone: Tone, mode: number, alpha: number) =>
    own(
      new ShaderMaterial({
        defines: { MODE: mode },
        uniforms: { ...shared, uTone: { value: new Color(TONE[tone]) }, uAlpha: { value: alpha }, uFlow: { value: 0 }, uFade: { value: 1.01 } },
        vertexShader: LIGHT_VERT,
        fragmentShader: LIGHT_FRAG,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
      }),
    );
  function light(geometry: BufferGeometry, tone: Tone, look: "plain" | "glass" | "beam" | "path" | "disc", alpha = 0.6, parent: Object3D = root): Light {
    const material = light0(tone, ["plain", "glass", "beam", "path", "disc"].indexOf(look), alpha);
    const mesh = new Mesh(own(geometry), material) as unknown as Light;
    mesh.renderOrder = 2;
    mesh.tone = (t) => {
      material.uniforms.uTone.value.copy(colours[t]);
      return mesh;
    };
    mesh.strength = (v) => {
      material.uniforms.uAlpha.value = v;
      mesh.visible = v > 0.004;
      return mesh;
    };
    mesh.flow = (v) => {
      material.uniforms.uFlow.value = v;
      return mesh;
    };
    return add(mesh, parent);
  }

  // ---- labels: text is drawn once per wording and kept
  const plane = own(new PlaneGeometry(1, 1));
  const cards = new Map<string, { map: CanvasTexture; w: number; h: number }>();
  function card(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
    let made = cards.get(key);
    if (!made) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(w);
      canvas.height = Math.ceil(h);
      draw(canvas.getContext("2d")!);
      const map = own(new CanvasTexture(canvas));
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 4;
      made = { map, w: canvas.width, h: canvas.height };
      cards.set(key, made);
    }
    return made;
  }
  function sprite(parent: Object3D): { mesh: Label; u: ShaderMaterial["uniforms"] } {
    const material = own(
      new ShaderMaterial({
        uniforms: { ...shared, map: { value: null }, uSize: { value: { x: 0.1, y: 0.03 } }, uFade: { value: 1 } },
        vertexShader: LABEL_VERT,
        fragmentShader: LABEL_FRAG,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    const mesh = new Mesh(plane, material) as unknown as Label;
    mesh.renderOrder = 10;
    mesh.frustumCulled = false;
    mesh.fade = (v) => {
      material.uniforms.uFade.value = clamp01(v);
      mesh.visible = v > 0.01;
      return mesh;
    };
    return { mesh: add(mesh, parent), u: material.uniforms };
  }
  /** A short tag with an icon, so that the state never depends on colour alone. `size` is the text height in metres. */
  function label(text: string, { tone = "blue" as Tone, icon = "none" as Icon, size = 0.026, parent = root as Object3D, mono = false } = {}): Label {
    const { mesh, u } = sprite(parent);
    mesh.set = (words, t = tone, i = icon) => {
      const F = 52;
      const made = card(`${words}|${t}|${i}|${mono}`, ...measure(words, i, F, mono), (c) => drawLabel(c, words, t, i, F, mono));
      u.map.value = made.map;
      const k = (size * 1.45) / F;
      u.uSize.value.x = made.w * k;
      u.uSize.value.y = made.h * k;
      return mesh;
    };
    return mesh.set(text);
  }
  /** A picture drawn by hand, for scoreboards and the like. `w` is its width in metres, `draw` works on a pw x ph canvas. */
  function poster(key: string, w: number, pw: number, ph: number, draw: (c: CanvasRenderingContext2D) => void, parent: Object3D = root): Label {
    const { mesh, u } = sprite(parent);
    u.map.value = card(key, pw, ph, draw).map;
    u.uSize.value.x = w;
    u.uSize.value.y = (w * ph) / pw;
    return mesh;
  }

  /** A travelling dashed line through some points. */
  const path = (points: V3[], tone: Tone = "blue", alpha = 0.7, r = 0.0016, parent: Object3D = root) =>
    light(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, "catmullrom", 0.4), 48, r, 6), tone, "path", alpha, parent);
  /** Signal rings growing out of a point: call `spread(u)` with a running number. */
  function waves(count: number, radius: number, tone: Tone = "blue", parent: Object3D = root) {
    const g = new Group();
    const rings = Array.from({ length: count }, () => light(ring(1, 0.012), tone, "plain", 0.6, g));
    return Object.assign(add(g, parent), {
      rings,
      spread(u: number, strength = 1) {
        rings.forEach((r, i) => {
          const k = (((u + i / count) % 1) + 1) % 1;
          r.scale.setScalar(Math.max(0.001, k * radius));
          r.strength(strength * 0.8 * (1 - k) * Math.min(1, k * 6));
        });
      },
    });
  }

  // ---------------------------------------------------------------- figures
  /** The robot of every story: friendly, round, two bright eyes. About 0.13 m tall, feet at 0. */
  function robot(tone: Tone = "blue", parent: Object3D = root) {
    const g = add(new Group(), parent);
    const body = solid([{ g: rbox(0.062, 0.052, 0.044, 0.016), at: [0, 0.036, 0] }, { g: cyl(0.02, 0.012, 0.026), at: [0, 0.006, 0] }, { g: cyl(0.009, 0.012), at: [0, 0.066, 0] }, { g: rbox(0.026, 0.004, 0.004, 0.002), at: [0, 0.042, 0.023], glow: 1 }], tone, { parent: g });
    const head = add(new Group(), g);
    head.position.y = 0.096;
    const skull = solid([{ g: rbox(0.076, 0.056, 0.056, 0.02) }, { g: cyl(0.002, 0.018, 0.002, 8), at: [0, 0.036, 0] }, { g: ball(0.006, 12), at: [0, 0.048, 0], glow: 1 }, { g: cyl(0.01, 0.008), at: [-0.04, 0, 0], rot: [0, 0, Math.PI / 2] }, { g: cyl(0.01, 0.008), at: [0.04, 0, 0], rot: [0, 0, Math.PI / 2] }], tone, { parent: head });
    const eyes = solid([{ g: pill(0.0055, 0.007), at: [-0.016, 0.002, 0.0285], glow: 1.9 }, { g: pill(0.0055, 0.007), at: [0.016, 0.002, 0.0285], glow: 1.9 }], "white", { parent: head });
    const arm = (x: number) => {
      const a = add(new Group(), g);
      a.position.set(x, 0.052, 0);
      const mesh = solid([{ g: pill(0.0065, 0.026), at: [0, -0.018, 0] }, { g: ball(0.009, 12), at: [0, -0.037, 0] }], tone, { parent: a });
      return Object.assign(a, { mesh });
    };
    const left = arm(-0.04);
    const right = arm(0.04);
    const skins = [body, skull, left.mesh, right.mesh];
    return Object.assign(g, {
      head,
      eyes,
      left,
      right,
      tone(t: Tone, glow = 0) {
        for (const m of skins) m.tone(t, glow);
      },
      fade(v: number) {
        for (const m of [...skins, eyes]) m.fade(v);
      },
      /** small life: breathing, blinking; t in seconds */
      idle(t: number) {
        body.scale.y = 1 + 0.015 * Math.sin(t * 2.2);
        eyes.scale.y = 1 - 0.9 * during(t % 4.1, 3.7, 3.95, 0.1);
      },
      /** talking: the head bobs */
      talk(t: number, k: number) {
        head.rotation.x = 0.1 * k * Math.sin(t * 9);
      },
    });
  }

  /** A person: smooth, faceless, round head. About 0.16 m tall, feet at 0. */
  function person(tone: Tone = "green", parent: Object3D = root) {
    const g = add(new Group(), parent);
    const torso = solid([{ g: cyl(0.03, 0.082, 0.02, 24), at: [0, 0.041, 0] }, { g: ball(0.0245, 20), at: [0, 0.084, 0] }], tone, { parent: g });
    const head = solid([{ g: ball(0.022, 22) }], tone, { parent: g });
    head.position.y = 0.134;
    const arm = (x: number) => {
      const a = add(new Group(), g);
      a.position.set(x, 0.088, 0);
      const mesh = solid([{ g: pill(0.0068, 0.036), at: [0, -0.022, 0] }], tone, { parent: a });
      return Object.assign(a, { mesh });
    };
    const left = arm(-0.03);
    const right = arm(0.03);
    left.rotation.z = -0.16;
    right.rotation.z = 0.16;
    const skins = [torso, head, left.mesh, right.mesh];
    return Object.assign(g, {
      head,
      left,
      right,
      tone(t: Tone, glow = 0) {
        for (const m of skins) m.tone(t, glow);
      },
      fade(v: number) {
        for (const m of skins) m.fade(v);
      },
    });
  }

  /** A guard is a person with a helmet and a shield that carries a check mark. */
  function guard(tone: Tone = "blue", parent: Object3D = root) {
    const p = person(tone, parent);
    const helmet = solid([{ g: new SphereGeometry(0.0265, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), at: [0, 0.137, 0] }, { g: rbox(0.006, 0.02, 0.05, 0.003), at: [0, 0.163, 0], glow: 0.6 }, { g: ring(0.0265, 0.0028), at: [0, 0.1365, 0], rot: [Math.PI / 2, 0, 0], glow: 0.6 }], tone, { parent: p });
    const shield = solid([{ g: slab(0.006, crest(0.03, 0.074)), at: [0, 0, 0] }, { g: slab(0.008, tick(0.026)), at: [0, 0.002, 0.001], glow: 1.4 }], tone, { parent: p });
    shield.position.set(-0.034, 0.055, 0.03);
    const { tone: skin, fade } = p;
    return Object.assign(p, {
      shield,
      helmet,
      tone(t: Tone, glow = 0) {
        skin(t, glow);
        helmet.tone(t, glow);
        shield.tone(t, glow);
      },
      fade(v: number) {
        fade(v);
        helmet.fade(v);
        shield.fade(v);
      },
    });
  }

  /** A page with a folded corner and lines of text. Centre at 0. */
  const file = (tone: Tone = "blue", parent: Object3D = root, w = 0.05) => {
    const h = w * 1.3;
    const f = w * 0.28;
    return solid(
      [
        { g: slab(0.004, (s) => void s.moveTo(-w / 2, -h / 2).lineTo(w / 2, -h / 2).lineTo(w / 2, h / 2 - f).lineTo(w / 2 - f, h / 2).lineTo(-w / 2, h / 2).closePath()) },
        ...[0.12, -0.06, -0.24].map((y, i) => ({ g: box(w * [0.5, 0.66, 0.4][i], h * 0.05, 0.006), at: [-w * [0.08, 0, 0.13][i], h * y, 0] as V3, glow: 1.2 })),
      ],
      tone,
      { parent, edges: true },
    );
  };

  /** A key, 0.05 m long, lying along x. */
  const key = (tone: Tone = "orange", parent: Object3D = root) =>
    solid([{ g: ring(0.011, 0.0035), at: [-0.016, 0, 0] }, { g: cyl(0.003, 0.036, 0.003, 10), at: [0.012, 0, 0], rot: [0, 0, Math.PI / 2] }, { g: box(0.004, 0.011, 0.004), at: [0.026, -0.006, 0] }, { g: box(0.004, 0.008, 0.004), at: [0.017, -0.005, 0] }], tone, { parent });

  /** A soft cloud, about `w` wide. */
  const cloud = (w = 0.16, tone: Tone = "blue", parent: Object3D = root) =>
    solid([{ g: ball(w * 0.2), at: [-w * 0.26, 0, 0] }, { g: ball(w * 0.27), at: [0, w * 0.09, 0] }, { g: ball(w * 0.2), at: [w * 0.27, w * 0.01, 0] }, { g: pill(w * 0.13, w * 0.5), at: [0, -w * 0.07, 0], rot: [0, 0, Math.PI / 2] }], tone, { parent });

  /** A server: a slim cabinet with drawers and lamps. Feet at 0. */
  const server = (h = 0.18, tone: Tone = "blue", parent: Object3D = root) =>
    solid(
      [
        { g: rbox(0.1, h, 0.08, 0.008), at: [0, h / 2, 0] },
        ...Array.from({ length: Math.floor(h / 0.036) }, (_, i) => [
          { g: box(0.08, 0.002, 0.004), at: [0, 0.03 + i * 0.036, 0.041] as V3, glow: 0.8 },
          { g: ball(0.003, 8), at: [0.034, 0.044 + i * 0.036, 0.041] as V3, glow: 1.6 },
        ]).flat(),
      ],
      tone,
      { parent, edges: true },
    );

  /** A gate that faces the visitor: a wall with an arch, and bars that rise. Feet at 0. */
  function gate(w = 0.36, h = 0.24, door = 0.12, tone: Tone = "blue", parent: Object3D = root) {
    const g = add(new Group(), parent);
    const top = h * 0.68;
    const tooth = w / 9;
    const wall = solid(
      [
        {
          g: slab(0.04, (s) => {
            s.moveTo(-w / 2, 0).lineTo(-w / 2, h);
            for (let i = 0; i < 9; i++) {
              const x = -w / 2 + i * tooth;
              const y = i % 2 ? h - 0.022 : h;
              s.lineTo(x, y).lineTo(x + tooth, y);
            }
            s.lineTo(w / 2, 0).closePath();
            const hole = new Path();
            hole.moveTo(-door / 2, 0.0001).lineTo(-door / 2, top - door / 2).absarc(0, top - door / 2, door / 2, Math.PI, 0, true).lineTo(door / 2, 0.0001).closePath();
            s.holes.push(hole);
          }),
        },
        { g: ring(door / 2 + 0.004, 0.003, Math.PI), at: [0, top - door / 2, 0.021], glow: 0.9 },
      ],
      tone,
      { parent: g, edges: true },
    );
    const bars = solid(
      [
        ...[-0.38, -0.19, 0, 0.19, 0.38].map((x) => ({ g: cyl(0.0035, top, 0.0035, 8), at: [x * door, top / 2, 0] as V3 })),
        ...[0.25, 0.5, 0.75].map((y) => ({ g: box(door * 0.96, 0.005, 0.005), at: [0, y * top, 0] as V3 })),
      ],
      tone,
      { parent: g },
    );
    return Object.assign(g, {
      wall,
      bars,
      /** 0 shut, 1 open */
      open(k: number) {
        bars.scale.y = 1 - 0.86 * k;
        bars.position.y = top * 0.86 * k;
      },
    });
  }

  function dispose() {
    for (const d of disposables) d.dispose();
    disposables.clear();
    root.removeFromParent();
  }
  return { root, own, add, solid, light, label, poster, path, waves, robot, person, guard, file, key, cloud, server, gate, dispose };
}

const crest = (w: number, h: number) => (s: Shape) =>
  void s.moveTo(-w, h / 2).quadraticCurveTo(0, h / 2 + 0.006, w, h / 2).lineTo(w, 0).quadraticCurveTo(w * 0.9, -h * 0.38, 0, -h / 2).quadraticCurveTo(-w * 0.9, -h * 0.38, -w, 0).closePath();
/** a check mark about `w` wide */
export const tick = (w: number) => (s: Shape) =>
  void s.moveTo(-w * 0.5, 0).lineTo(-w * 0.32, w * 0.16).lineTo(-w * 0.12, -w * 0.06).lineTo(w * 0.34, w * 0.42).lineTo(w * 0.5, w * 0.25).lineTo(-w * 0.12, -w * 0.4).closePath();
export const crossShape = (w: number) => (s: Shape) => {
  const a = w / 2;
  const b = w * 0.14;
  s.moveTo(-a, -a + b).lineTo(-b, 0).lineTo(-a, a - b).lineTo(-a + b, a).lineTo(0, b).lineTo(a - b, a).lineTo(a, a - b).lineTo(b, 0).lineTo(a, -a + b).lineTo(a - b, -a).lineTo(0, -b).lineTo(-a + b, -a).closePath();
};

// ---------------------------------------------------------------- drawing on labels
const FONT = (px: number, mono: boolean) => (mono ? `700 ${px * 0.86}px "B612 Mono", Consolas, monospace` : `650 ${px}px "Archivo", Arial, sans-serif`);
let ruler: CanvasRenderingContext2D | null = null;
function measure(text: string, icon: Icon, F: number, mono: boolean): [number, number] {
  ruler ??= document.createElement("canvas").getContext("2d")!;
  ruler.font = FONT(F, mono);
  return [Math.max(F * 1.9, (text ? ruler.measureText(text).width + F * 1.1 : 0) + (icon === "none" ? 0 : F * (text ? 1.15 : 1.9))), F * 1.9];
}
export function drawIcon(c: CanvasRenderingContext2D, icon: Icon, x: number, y: number, r: number, colour: string) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = c.fillStyle = colour;
  c.lineWidth = r * 0.34;
  c.lineCap = c.lineJoin = "round";
  c.beginPath();
  if (icon === "check") c.moveTo(-r * 0.8, r * 0.05), c.lineTo(-r * 0.2, r * 0.65), c.lineTo(r * 0.85, -r * 0.6);
  else if (icon === "cross") c.moveTo(-r * 0.65, -r * 0.65), c.lineTo(r * 0.65, r * 0.65), c.moveTo(r * 0.65, -r * 0.65), c.lineTo(-r * 0.65, r * 0.65);
  else if (icon === "eye") c.ellipse(0, 0, r, r * 0.62, 0, 0, 7), c.moveTo(r * 0.2, 0), c.arc(0, 0, r * 0.2, 0, 7);
  else if (icon === "alert") c.moveTo(0, -r * 0.9), c.lineTo(r, r * 0.8), c.lineTo(-r, r * 0.8), c.closePath(), c.moveTo(0, -r * 0.2), c.lineTo(0, r * 0.3);
  else if (icon === "lock") c.rect(-r * 0.7, -r * 0.1, r * 1.4, r), c.moveTo(-r * 0.42, -r * 0.1), c.arc(0, -r * 0.4, r * 0.42, Math.PI, 0), c.lineTo(r * 0.42, -r * 0.1);
  else if (icon === "person") c.arc(0, -r * 0.45, r * 0.38, 0, 7), c.moveTo(-r * 0.75, r * 0.85), c.quadraticCurveTo(0, -r * 0.25, r * 0.75, r * 0.85);
  c.stroke();
  if (icon === "question") {
    c.font = `800 ${r * 2.1}px "Archivo", Arial, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("?", 0, r * 0.12);
  }
  c.restore();
}
function drawLabel(c: CanvasRenderingContext2D, text: string, tone: Tone, icon: Icon, F: number, mono: boolean) {
  const { width: w, height: h } = c.canvas;
  c.beginPath();
  c.roundRect(3, 3, w - 6, h - 6, F * 0.42);
  c.fillStyle = "rgb(6 12 24 / 0.86)";
  c.fill();
  c.lineWidth = 4;
  c.strokeStyle = css(tone);
  c.stroke();
  const r = F * 0.4;
  if (icon !== "none") drawIcon(c, icon, text ? F * 0.95 : w / 2, h / 2, r, css(tone));
  c.font = FONT(F, mono);
  c.fillStyle = "#f2f7ff";
  c.textBaseline = "middle";
  c.textAlign = "right";
  c.fillText(text, w - F * 0.55, h / 2 + F * 0.05);
}
export const toneCss = css;
export type { Cue, Material };

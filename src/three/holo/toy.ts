// The real objects on the shelf: lit in the shader like the baked room around them, and they dim with it.
import { AdditiveBlending, type BufferGeometry, CanvasTexture, Color, DoubleSide, Group, type IUniform, Mesh, type Object3D, PlaneGeometry, ShaderMaterial, SRGBColorSpace } from "three";
import { fuse, type Part } from "./kit";

const VERT = /* glsl */ `
  attribute vec3 color; attribute float glow;
  varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vG;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    vC = color;
    vG = glow;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
/* ceiling light from the front, the warm strip behind the shelf, the cool monitor below */
const FRAG = /* glsl */ `
  uniform float uDim, uRest, uLit, uGlow, uFloor; uniform vec3 uBeam;
  varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vG;
  #include <common>
  #include <dithering_pars_fragment>
  void main() {
    vec3 n = normalize(gl_FrontFacing ? vN : -vN);
    vec3 v = normalize(cameraPosition - vW);
    vec3 key = normalize(vec3(0.25, 0.75, 0.62));
    float d = max(0.0, dot(n, key) * 0.75 + 0.25);
    vec3 light = vec3(0.20, 0.23, 0.29)
      + vec3(1.02, 1.0, 0.96) * d * d * 0.85
      + vec3(1.0, 0.60, 0.30) * pow(max(0.0, dot(n, normalize(vec3(0.0, -0.1, -1.0))) * 0.6 + 0.4), 2.0) * 0.55
      + vec3(0.25, 0.75, 0.85) * max(0.0, dot(n, vec3(0.0, -0.9, 0.42))) * 0.22;
    light *= 0.55 + 0.45 * smoothstep(0.0, 0.05, vW.y - uFloor);
    float gloss = pow(max(0.0, dot(n, normalize(key + v))), 48.0) * 0.35;
    float rim = pow(1.0 - max(0.0, dot(n, v)), 3.0);
    vec3 c = (vC * light + gloss + rim * vec3(0.10, 0.12, 0.15)) * mix(max(uDim, uRest), 1.0, uLit * 0.30);
    c += vC * vG * (1.0 + uGlow) * mix(max(uDim, uRest), 1.0, uLit) + uBeam * uLit * (0.05 + 0.5 * rim);
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <dithering_fragment>
  }`;
const GLASS = /* glsl */ `
  uniform float uDim, uRest, uLit;
  varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vG;
  void main() {
    vec3 v = normalize(cameraPosition - vW);
    float rim = 1.0 - abs(dot(normalize(vN), v));
    float sheen = smoothstep(0.018, 0.0, abs(fract((vW.x + vW.y * 0.8) * 3.2) - 0.5) - 0.05) * 0.05;
    gl_FragColor = vec4(vC, (0.045 + 0.5 * rim * rim * rim + sheen) * mix(max(uDim, uRest), 1.0, uLit));
    #include <colorspace_fragment>
  }`;

/* a written plate: dims like the glowing parts */
const PLATE = /* glsl */ `
  uniform sampler2D map; uniform float uDim, uRest, uLit;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(map, vUv);
    if (c.a < 0.5) discard;
    gl_FragColor = vec4(c.rgb * mix(max(uDim, uRest), 1.0, uLit), 1.0);
    #include <colorspace_fragment>
  }`;
const PLATE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

export interface Paint extends Part {
  c: number;
}
export interface Moment {
  /** running time in seconds */
  t: number;
  /** 0..1: this object's turn to move */
  turn: number;
  /** seconds since its turn began */
  s: number;
  /** 0..1: pointer or keyboard focus on it */
  hover: number;
  /** where the visitor's pointer is, as seen from the object: yaw and pitch, 0 when unknown */
  yaw: number;
  pitch: number;
  /** 0..1: its hologram is open above it */
  lit: number;
  /** the same as a switch, without the easing */
  open: boolean;
}
export type Toy = ReturnType<typeof createToy>;
/** Builds the object around (0, 0, 0) on its stand, at most 0.2 m wide and tall, and returns what moves it. */
export type Bait = (toy: Toy) => (m: Moment) => void;

/** `rest`: how bright it stays while another object's hologram is open */
export function createToy(uDim: IUniform<number>, floor: number, rest = 0.07) {
  const root = new Group();
  const uniforms = { uDim, uRest: { value: rest }, uLit: { value: 0 }, uFloor: { value: floor }, uBeam: { value: new Color(0x59b2ff) } };
  const disposables: { dispose(): void }[] = [];
  const mesh = (geometry: BufferGeometry, material: ShaderMaterial, parent: Object3D) => {
    disposables.push(geometry, material);
    const m = new Mesh(geometry, material);
    parent.add(m);
    return m;
  };
  return {
    root,
    lit: uniforms.uLit,
    /** colour of the light on it while its hologram is open: the beam of its world */
    beam: (hex: number) => void uniforms.uBeam.value.set(hex),
    group(parent: Object3D = root) {
      const g = new Group();
      parent.add(g);
      return g;
    },
    /** Painted parts as one mesh. `glow` returned with it brightens the parts that glow. */
    solid(parts: Paint[], parent: Object3D = root) {
      const glow = { value: 0 };
      const material = new ShaderMaterial({ uniforms: { ...uniforms, uGlow: glow }, vertexShader: VERT, fragmentShader: FRAG, dithering: true, side: DoubleSide });
      return Object.assign(mesh(fuse(parts), material, parent), { glow });
    },
    glass(parts: Paint[], parent: Object3D = root) {
      const m = mesh(fuse(parts), new ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: GLASS, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }), parent);
      m.renderOrder = 1;
      return m;
    },
    /** A picture drawn by hand on a pw x ph canvas, `w` metres wide, centred on its parent, facing +z. */
    panel(w: number, pw: number, ph: number, draw: (c: CanvasRenderingContext2D) => void, parent: Object3D = root) {
      const canvas = document.createElement("canvas");
      canvas.width = pw;
      canvas.height = ph;
      const c = canvas.getContext("2d")!;
      draw(c);
      const map = new CanvasTexture(canvas);
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 8;
      // the font may arrive after the object
      // shortcut: a room that is standing still shows the new writing only on its next frame
      void document.fonts.load('650 40px "Archivo"').then(() => {
        c.clearRect(0, 0, pw, ph);
        draw(c);
        map.needsUpdate = true;
      });
      disposables.push(map);
      return mesh(new PlaneGeometry(w, (w * ph) / pw), new ShaderMaterial({ uniforms: { ...uniforms, map: { value: map } }, vertexShader: PLATE_VERT, fragmentShader: PLATE }), parent);
    },
    dispose() {
      for (const d of disposables) d.dispose();
      root.removeFromParent();
    },
  };
}
export const shade = (hex: number, k: number) => new Color(hex).multiplyScalar(k).getHex();

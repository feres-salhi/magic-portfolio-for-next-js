// ADS-B: a living airspace. Contour land under a turning radar sweep, one small receiver, real planes and a ghost.
import { BufferAttribute, BufferGeometry, Group, OctahedronGeometry, RingGeometry, TorusGeometry } from "three";
import { stepSeconds } from "../../../content/holograms";
import { story } from "../../../content/stories/adsb-spoofing-detector";
import { box, cyl, during, fuse, type HoloScene, type Kit, type Label, mix, pop, ramp, ring, ball, type Tone, type World } from "../kit";

export const world: World = {
  tones: { blue: 0x35e87a, second: 0x1d9457, orange: 0xffa51f, red: 0xff3448, green: 0xb4ff4a, grey: 0x7d9a8b, white: 0xd5ffe6 },
  beam: 0x35e87a,
  back: [0x03190d, 0x010503],
  body: { ambient: 0.035, diffuse: 0.19, rim: 0.7, scan: 0, grain: 0.05 },
  card: { fill: "rgb(1 16 8 / 0.9)", text: "#e2ffee", round: 0, line: 3 },
  build: "sweep",
  cone: [0.3, 0.17, 64],
  dust: 0,
  gather: false,
  sway: [0.04, 0.13],
};

const IDS = story.steps.map((s) => s.id);
const START = story.steps.map((_, i) => story.steps.slice(0, i).reduce((a, s) => a + stepSeconds(s), 0));
const LOOP = story.steps.reduce((a, s) => a + stepSeconds(s), 0);
const RX = 0.375;
const RZ = 0.21;
type V3 = [number, number, number];

/** the land: a few hills, flat at the rim */
const HILLS = [[-0.2, -0.08, 0.072, 0.09], [0.14, -0.1, 0.062, 0.08], [0.25, 0.06, 0.042, 0.07], [-0.08, 0.1, 0.036, 0.06], [0.04, -0.02, 0.022, 0.05], [-0.3, 0.07, 0.03, 0.05]];
const height = (x: number, z: number) => {
  const edge = Math.max(0, 1 - (x / RX) ** 2 - (z / RZ) ** 2);
  return HILLS.reduce((a, [hx, hz, h, r]) => a + h * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (r * r)), 0) * Math.min(1, edge * 2.5);
};

/** marching squares over the land: one polyline of two points per piece of contour */
function contours(levels: number[]) {
  const NX = 96;
  const NZ = 56;
  const out: V3[][] = [];
  const at = (i: number, j: number): [number, number] => [-RX + (2 * RX * i) / NX, -RZ + (2 * RZ * j) / NZ];
  for (const level of levels)
    for (let i = 0; i < NX; i++)
      for (let j = 0; j < NZ; j++) {
        const c = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
        if (c.some(([x, z]) => (x / RX) ** 2 + (z / RZ) ** 2 > 1)) continue;
        const v = c.map(([x, z]) => height(x, z) - level);
        const cuts: V3[] = [];
        for (let k = 0; k < 4; k++) {
          const n = (k + 1) % 4;
          if (v[k] < 0 === v[n] < 0) continue;
          const u = v[k] / (v[k] - v[n]);
          cuts.push([mix(c[k][0], c[n][0], u), level + 0.0012, mix(c[k][1], c[n][1], u)]);
        }
        if (cuts.length >= 2) out.push([cuts[0], cuts[1]]);
      }
  return out;
}

function land() {
  const R = 14;
  const A = 72;
  const p = (r: number, a: number): V3 => {
    const x = Math.cos((a / A) * Math.PI * 2) * (r / R) * RX;
    const z = Math.sin((a / A) * Math.PI * 2) * (r / R) * RZ;
    return [x, height(x, z) - 0.001, z];
  };
  const at: number[] = [];
  for (let r = 0; r < R; r++)
    for (let a = 0; a < A; a++) at.push(...p(r, a), ...p(r + 1, a + 1), ...p(r + 1, a), ...p(r, a), ...p(r, a + 1), ...p(r + 1, a + 1));
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.computeVertexNormals();
  return g;
}

const ellipse = (kx: number, y: number, n = 96): V3[] => Array.from({ length: n + 1 }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * RX * kx, y, Math.sin((i / n) * Math.PI * 2) * RZ * kx]);

/** an airliner, nose towards +x, 0.064 long */
const airliner = () =>
  fuse([
    { g: cyl(0.0065, 0.044, 0.0065, 10), rot: [0, 0, -Math.PI / 2], glow: 0.55 },
    { g: cyl(0.0065, 0.012, 0.0008, 10), at: [0.028, 0, 0], rot: [0, 0, -Math.PI / 2], glow: 0.55 },
    { g: cyl(0.0025, 0.012, 0.0065, 10), at: [-0.028, 0, 0], rot: [0, 0, -Math.PI / 2], glow: 0.55 },
    ...[-1, 1].flatMap((k) => [
      { g: box(0.013, 0.002, 0.036), at: [-0.003, -0.001, k * 0.019] as V3, rot: [0, k * -0.42, 0] as V3, glow: 0.9 },
      { g: box(0.008, 0.002, 0.016), at: [-0.029, 0.001, k * 0.009] as V3, rot: [0, k * -0.5, 0] as V3, glow: 0.9 },
    ]),
    { g: box(0.011, 0.018, 0.002), at: [-0.03, 0.01, 0], rot: [0, 0, 0.5], glow: 0.9 },
  ]);

export default function adsb(kit: Kit): HoloScene {
  const { solid, light, label, lines, lights, poster } = kit;
  const stage = kit.add(new Group());
  stage.position.y = 0.058;
  const group = (parent: Group = stage) => kit.add(new Group(), parent);

  // ---- the land
  solid(land(), "second", { parent: stage }).tone("second", -0.02);
  lines(contours([0.006, 0.017, 0.029, 0.042, 0.056]), "blue", 0.75, stage);
  lines(contours([0.012, 0.023, 0.035, 0.049, 0.064]), "second", 0.7, stage);
  lines([ellipse(1, 0.001), ellipse(1.035, 0.001)], "blue", 0.85, stage);
  lines([ellipse(0.35, 0.002), ellipse(0.68, 0.002)], "second", 0.6, stage);
  lines(
    Array.from({ length: 72 }, (_, i) => {
      const a = (i / 72) * Math.PI * 2;
      return [1.035, i % 6 ? 1.06 : 1.095].map((k): V3 => [Math.cos(a) * RX * k, 0.001, Math.sin(a) * RZ * k]);
    }),
    "second",
    0.8,
    stage,
  );

  // ---- the radar sweep: a bright hand and its fading wake
  const radar = group();
  radar.position.y = 0.072;
  radar.scale.z = RZ / RX;
  const hand = group(radar);
  for (let i = 0; i < 8; i++) {
    const wedge = light(new RingGeometry(0.02, RX * 0.98, 10, 1, i * 0.09, 0.09), "blue", "plain", 0.11 * (1 - i / 8) ** 1.5, hand);
    wedge.rotation.x = -Math.PI / 2;
    wedge.scale.y = -1;
  }
  lines([[[0, 0, 0], [RX, 0, 0]]], "white", 0.8, hand);

  // ---- the receiver: a small mast and its dongle
  const receiver = group();
  receiver.position.set(0.01, height(0.01, 0.045), 0.045);
  solid(
    [
      { g: cyl(0.004, 0.1, 0.003, 8), at: [0, 0.05, 0], glow: 0.5 },
      ...[0, 1, 2, 3].map((i) => ({ g: cyl(0.0016, 0.04, 0.0016, 6), at: [Math.cos(i * 1.5708) * 0.017, 0.066, Math.sin(i * 1.5708) * 0.017] as V3, rot: [Math.sin(i * 1.5708) * 1.0, 0, -Math.cos(i * 1.5708) * 1.0] as V3, glow: 0.5 })),
      { g: ball(0.007, 10), at: [0, 0.103, 0], glow: 1.5 },
    ],
    "white",
    { parent: receiver },
  );
  solid([{ g: box(0.05, 0.015, 0.022), at: [0.038, 0.008, 0.008] }, { g: box(0.008, 0.008, 0.012), at: [0.067, 0.008, 0.008] }], "blue", { parent: receiver, edges: true });
  const lamp = solid([{ g: ball(0.0035, 8), at: [0.05, 0.018, 0.015], glow: 1.8 }], "green", { parent: receiver });
  const rings = kit.waves(3, 0.075, "blue", receiver);
  rings.position.y = 0.103;
  rings.rotation.x = Math.PI / 2;

  // ---- the planes: each flies closed rounds, a whole number of them per loop
  const skin = airliner();
  kit.own(skin);
  const FLIGHTS: [cx: number, cz: number, ax: number, az: number, y: number, rounds: number, phase: number][] = [
    [-0.16, 0.03, 0.13, 0.085, 0.24, 4, 0.4],
    [0.16, -0.02, 0.13, 0.09, 0.17, 3, 2.6],
    [-0.02, -0.08, 0.27, 0.07, 0.3, 2, 4.4],
  ];
  const where = (f: number, T: number): V3 => {
    const [cx, cz, ax, az, y, rounds, phase] = FLIGHTS[f];
    const a = (T / LOOP) * rounds * Math.PI * 2 + phase;
    return [cx + ax * Math.cos(a), y + 0.008 * Math.sin(a * 2), cz + az * Math.sin(a)];
  };
  const heading = (o: Group, from: V3, to: V3) => (o.rotation.y = Math.atan2(-(to[2] - from[2]), to[0] - from[0]));
  const planes = FLIGHTS.map(() => {
    const g = group();
    const body = solid(skin.clone(), "white", { parent: g });
    const drop = light(cyl(0.0007, 1, 0.0007, 5), "second", "plain", 0.7, stage);
    const shadow = light(ring(0.009, 0.0009), "blue", "plain", 0.8, stage);
    shadow.rotation.x = -Math.PI / 2;
    return { g, body, drop, shadow };
  });
  const TRAIL = 34;
  const trails = lights(TRAIL * 4, 0.0085, stage);

  // the ghost: see-through, with a drawn outline
  const ghost = group();
  const haze = light(skin.clone(), "white", "plain", 0.34, ghost);
  const wire: V3[][] = [
    [[0.034, 0, 0], [0.006, 0, 0.006], [-0.012, 0, 0.037], [-0.018, 0, 0.037], [-0.01, 0, 0.006], [-0.026, 0, 0.004], [-0.036, 0, 0.018], [-0.038, 0, 0.004], [-0.034, 0, 0]],
  ];
  wire.push(wire[0].map(([x, y, z]): V3 => [x, y, -z]));
  wire.push([[-0.024, 0, 0], [-0.037, 0.02, 0], [-0.04, 0.019, 0], [-0.036, 0, 0]]);
  const outline = lines(wire, "white", 0.9, ghost);
  const halo = light(new TorusGeometry(0.042, 0.0012, 6, 32), "red", "plain", 0.9, ghost);
  halo.rotation.x = Math.PI / 2;
  const jumpLine = kit.path([[-0.22, 0.2, 0.1], [0, 0.34, 0.04], [0.14, 0.23, 0.06]], "red", 0.9, 0.0022, stage);

  // ---- what was learned: a cloud of points over three axes
  const CLOUD: V3 = [0.22, 0.37, -0.09];
  const N = Math.round(420 * kit.detail);
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const points = Array.from({ length: N }, (): V3 => {
    const r = Math.cbrt(random()) * (0.55 + 0.45 * random());
    const a = random() * Math.PI * 2;
    const u = random() * 2 - 1;
    const w = Math.sqrt(1 - u * u);
    return [w * Math.cos(a) * r * 0.1, u * r * 0.052, w * Math.sin(a) * r * 0.055];
  });
  const cloud = lights(N, 0.0075, stage);
  const axes = lines(
    [
      [[-0.115, -0.06, 0.05], [0.115, -0.06, 0.05]],
      [[-0.115, -0.06, 0.05], [-0.115, 0.06, 0.05]],
      [[-0.115, -0.06, 0.05], [-0.115, -0.06, -0.06]],
    ],
    "second",
    0.9,
    stage,
  );
  axes.position.set(...CLOUD);
  const shell = light(new TorusGeometry(1, 0.012, 6, 56), "second", "plain", 0.6, stage);
  shell.position.set(...CLOUD);
  shell.scale.set(0.108, 0.058, 0.04);
  const probe = solid([{ g: new OctahedronGeometry(0.014), glow: 1.2 }], "white", { parent: stage });
  const probeRing = light(ring(0.022, 0.0016), "white", "plain", 0.9, stage);

  // ---- three gauges at the rim
  const GAUGES: [name: string, x: number, z: number][] = [
    ["ground speed", -0.265, 0.165],
    ["climb rate", -0.085, 0.215],
    ["step distance", 0.265, 0.165],
  ];
  const gauges = GAUGES.map(([name, x, z]) => {
    const g = group();
    g.position.set(x, 0.042, z);
    g.rotation.x = -0.5;
    const face = solid([{ g: cyl(0.045, 0.006, 0.045, 32), at: [0, 0, -0.005], rot: [Math.PI / 2, 0, 0] }], "second", { parent: g });
    face.tone("second", -0.02);
    const bezel = solid([{ g: ring(0.047, 0.0028), glow: 0.6 }], "blue", { parent: g });
    solid(
      Array.from({ length: 11 }, (_, i) => {
        const a = 2.2 - i * 0.44 + Math.PI / 2;
        return { g: box(i % 5 ? 0.006 : 0.01, 0.0016, 0.001), at: [Math.cos(a) * 0.037, Math.sin(a) * 0.037, 0] as V3, rot: [0, 0, a] as V3, glow: 1 };
      }),
      "white",
      { parent: g },
    );
    // the part of the scale the real flights never reached
    solid([{ g: new TorusGeometry(0.031, 0.0032, 6, 20, 1.3), rot: [0, 0, Math.PI / 2 - 2.25], glow: 0.9 }], "red", { parent: g });
    const needle = group(g);
    needle.position.z = 0.004;
    const pin = solid([{ g: box(0.0042, 0.036, 0.002), at: [0, 0.016, 0], glow: 1.4 }, { g: cyl(0.0065, 0.004, 0.0065, 12), rot: [Math.PI / 2, 0, 0], glow: 1 }], "white", { parent: needle });
    const tag = label(name, { tone: "second", size: 0.018, parent: stage });
    tag.position.set(x, -0.014, z + 0.03);
    return { g, needle, pin, bezel, tag };
  });

  // ---- the result card
  const score = poster("score", 0.42, 1100, 520, (c) => {
    c.fillStyle = "rgb(1 16 8 / 0.93)";
    c.fillRect(4, 4, 1092, 512);
    c.strokeStyle = kit.css("blue");
    c.lineWidth = 6;
    c.strokeRect(4, 4, 1092, 512);
    c.textBaseline = "middle";
    c.textAlign = "center";
    c.fillStyle = "#e2ffee";
    c.font = '800 150px "Archivo", Arial, sans-serif';
    c.fillText("310 of 310", 550, 130);
    c.font = '650 56px "Archivo", Arial, sans-serif';
    c.fillText("obvious synthetic attacks caught", 550, 250);
    c.fillStyle = kit.css("orange");
    c.fillRect(120, 318, 860, 3);
    c.fillStyle = "#e2ffee";
    c.font = '800 84px "Archivo", Arial, sans-serif';
    c.fillText("1.6% false alarms", 550, 400);
    c.font = '600 46px "Archivo", Arial, sans-serif';
    c.fillText("5 of 310 real movement steps", 550, 478);
  }, stage);
  score.position.set(0, 0.29, 0.06);

  const tag = (size = 0.022) => label("", { size, parent: stage });
  const main = tag(0.028);
  const second = tag();
  const third = tag();
  const say = (l: Label, at: V3, text: string, k: number, tone: Tone = "blue", icon: "check" | "cross" | "question" | "alert" | "eye" | "none" = "none") => {
    l.set(text, tone, icon).fade(k);
    l.position.set(...at);
    l.scale.setScalar(0.7 + 0.3 * Math.min(1.1, k));
  };

  return {
    angle: [-0.12, 0.54],
    update({ step, index, s, d, calm }) {
      const id = step.id;
      const T = START[index] + s;
      const cycle = (n: number) => (T / LOOP) * n * Math.PI * 2;
      const shown = (a: number, b = d) => ramp(s, a, a + 0.4) * (1 - ramp(s, b - 0.45, b));
      for (const l of [main, second, third]) l.visible = false;

      hand.rotation.y = -cycle(Math.round(LOOP / 6));
      rings.spread((T / LOOP) * Math.round(LOOP / 2.4), id === "cast" ? 1 : 0.55);
      lamp.tone("green", 0.3 * Math.sin(cycle(61)));

      // ---- real planes, their trails and their shadows
      const climb = id === "flaw" ? during(s, 0.6, d - 0.2, 3) : 0;
      planes.forEach((p, f) => {
        const here = where(f, T);
        const next = where(f, T + 0.1);
        const up = f === 0 ? 0.075 * climb : 0;
        here[1] += up;
        p.g.position.set(...here);
        heading(p.g, here, next);
        p.g.rotation.z = f === 0 && id === "flaw" ? 0.28 * during(s, 0.8, 5, 1) : 0;
        const ground = height(here[0], here[2]);
        p.drop.scale.y = here[1] - ground;
        p.drop.position.set(here[0], (here[1] + ground) / 2, here[2]);
        p.shadow.position.set(here[0], ground + 0.002, here[2]);
        for (let i = 0; i < TRAIL; i++) {
          const q = where(f, T - 0.12 - i * 0.14);
          const lifted = f === 0 && id === "flaw" ? 0.075 * during(s - i * 0.14, 0.6, d - 0.2, 3) : 0;
          trails.put(f * TRAIL + i, q[0], q[1] + lifted, q[2], 0.85 * (1 - i / TRAIL) ** 1.4, "blue", 1 - 0.5 * (i / TRAIL));
        }
      });

      // ---- the ghost
      let at: V3 = [0.14, 0.23, 0.06];
      let toward: V3 = [1, 0.23, 0.06];
      let seen = 0;
      let flagged = 0;
      let jumped = 0;
      /** how long its trail is, in seconds of flight, and where it was */
      let past: ((back: number) => V3) | null = null;
      if (id === "problem") {
        seen = shown(3.2, d - 0.2);
        const path = (t: number): V3 => [0.02 + 0.16 * Math.cos(t * 0.35 + 3), 0.23, 0.07 + 0.05 * Math.sin(t * 0.35 + 3)];
        past = (b) => path(s - b);
        at = path(s);
        toward = path(s + 0.1);
      }
      if (id === "teleport") {
        seen = shown(0.4, d - 0.2);
        jumped = ramp(s, 3, 3.15);
        flagged = ramp(s, 4.6, 5);
        const path = (t: number): V3 => (t < 3.08 ? [-0.3 + 0.035 * t, 0.2, 0.1] : [0.12 + 0.02 * (t - 3), 0.23, 0.07]);
        at = path(s);
        toward = [at[0] + 1, at[1], at[2]];
        past = (b) => path(Math.max(0, s - b));
      }
      if (id === "speed") {
        seen = shown(0.5, d - 0.2);
        flagged = ramp(s, 4.4, 4.8);
        const path = (t: number): V3 => {
          const u = ramp(t, 1.6, 3.6);
          return [mix(-0.3, 0.16, u) + 0.008 * t, 0.22 + 0.02 * u, mix(0.1, 0.03, u)];
        };
        at = path(s);
        toward = path(s + 0.1);
        past = (b) => path(Math.max(0, s - b * (s < 4 ? 0.45 : 1)));
      }
      if (id === "height") {
        seen = shown(0.4, d - 0.2);
        flagged = ramp(s, 4.4, 4.8);
        const path = (t: number): V3 => [-0.2 + 0.018 * t, mix(0.17, 0.32, ramp(t, 2.6, 3)), 0.09];
        at = path(s);
        toward = [at[0] + 1, at[1], at[2]];
        past = (b) => path(Math.max(0, s - b));
      }
      if (id === "missed") {
        seen = shown(0.4, d - 0.2);
        const path = (t: number): V3 => [-0.16 + 0.027 * t, 0.2 + 0.004 * Math.sin(t), 0.1 - 0.004 * t];
        at = path(s);
        toward = path(s + 0.1);
        past = (b) => path(Math.max(0, s - b));
      }
      const glitch = !calm && seen > 0.01 ? (id === "teleport" ? during(s, 2.7, 3.5, 0.12) : id === "problem" ? during(s, 6.2, 6.8, 0.1) : 0) : 0;
      ghost.visible = seen > 0.01;
      ghost.position.set(at[0] + glitch * 0.012 * Math.sin(s * 47), at[1] + (calm ? 0 : 0.003 * Math.sin(s * 3)), at[2]);
      ghost.scale.setScalar(1.25 * Math.max(0.05, seen));
      heading(ghost, at, toward);
      const caught: Tone = flagged > 0.5 ? "red" : "white";
      haze.tone(caught).strength(0.4 * seen * (1 - 0.7 * glitch * Math.abs(Math.sin(s * 17))));
      outline.tone(caught);
      outline.strength(0.95 * seen);
      halo.strength(0.9 * flagged * seen);
      halo.scale.setScalar(1 + 0.12 * Math.sin(s * 4));
      for (let i = 0; i < TRAIL; i++) {
        const q = past ? past(0.12 + i * 0.14) : at;
        trails.put(3 * TRAIL + i, q[0], q[1], q[2], past ? 0.8 * seen * (1 - i / TRAIL) : 0, flagged > 0.5 ? "red" : "white", 0.75);
      }
      trails.done();
      jumpLine.strength(id === "teleport" ? 0.9 * jumped * (1 - ramp(s, d - 0.8, d)) : 0).flow(s * 0.8);

      // ---- the learned cloud
      const learned = id === "problem" ? 0 : id === "cast" ? ramp(s, 3.5, 9) : id === "limit" ? 1 - ramp(s, d - 1.8, d - 0.5) : 1;
      points.forEach((p, i) => {
        const k = ramp(learned, (i / N) * 0.8, (i / N) * 0.8 + 0.2);
        // still learning: the points fly in from the receiver
        cloud.put(i, mix(0.02, CLOUD[0] + p[0], k), mix(0.15, CLOUD[1] + p[1], k), mix(0.05, CLOUD[2] + p[2], k), k * (0.55 + 0.35 * Math.sin(cycle(20 + (i % 9)) + i)), i % 4 ? "blue" : "white");
      });
      cloud.done();
      axes.strength(0.9 * learned);
      shell.strength(0.55 * learned);

      // ---- one movement step is tested: does its point fall inside?
      const TEST: Record<string, [when: number, inside: boolean, off: V3, from: V3]> = {
        normal: [3.4, true, [0.01, 0.006, 0.03], where(0, START[2] + 3.4)],
        teleport: [3.6, false, [-0.165, -0.05, 0.04], [0.13, 0.23, 0.07]],
        speed: [3.4, false, [-0.165, 0.03, 0.03], [0.17, 0.24, 0.03]],
        height: [3.4, false, [-0.165, -0.02, 0.04], [-0.12, 0.32, 0.09]],
        missed: [3.6, true, [-0.045, -0.012, 0.035], [-0.04, 0.2, 0.08]],
      };
      const test = TEST[id];
      const fly = test ? ramp(s, test[0], test[0] + 1.3) : 0;
      const landed = test ? ramp(s, test[0] + 1.2, test[0] + 1.6) : 0;
      probe.visible = probeRing.visible = false;
      if (test && fly > 0 && s < d - 0.3) {
        const [, inside, off, from] = test;
        probe.visible = true;
        probe.position.set(mix(from[0], CLOUD[0] + off[0], fly), mix(from[1], CLOUD[1] + off[1], fly) + 0.05 * Math.sin(fly * Math.PI), mix(from[2], CLOUD[2] + off[2], fly));
        probe.scale.setScalar((1 - ramp(s, d - 0.8, d - 0.3)) * (1 + 0.3 * landed) + 0.001);
        probe.rotation.y = s * 2;
        probe.shift("white", inside ? "green" : "red", landed, 0.2);
        probeRing.position.copy(probe.position);
        probeRing.tone(inside ? "green" : "red").strength(landed * (1 - ramp(s, d - 0.8, d - 0.3)));
      }

      // ---- gauges: speed, climb, distance, needle up = middle of what was learned
      const hold = (a: number) => during(s, a, d - 0.2, 0.8);
      const reading = [0.42 + 0.03 * Math.sin(cycle(23)), 0.5 + 0.035 * Math.sin(cycle(31) + 1), 0.34 + 0.025 * Math.sin(cycle(27) + 2)];
      const set = (g: number, value: number, k: number) => (reading[g] = mix(reading[g], value, k));
      if (id === "normal") set(0, 0.55, hold(1)), set(2, 0.44, hold(1.4));
      if (id === "teleport") set(2, 0.97, ramp(s, 3.1, 3.4) * (1 - ramp(s, d - 1, d - 0.2)));
      if (id === "speed") set(0, 0.97, hold(2));
      if (id === "height") set(1, 0.98, ramp(s, 2.8, 3.1) * (1 - ramp(s, d - 1, d - 0.2)));
      if (id === "missed") set(0, 0.66, hold(1.2));
      if (id === "flaw") set(1, 0.96, during(s, 1.6, 6.4, 0.5)), set(1, 0.62, during(s, 6.4, d - 0.3, 0.6));
      gauges.forEach((g, i) => {
        g.needle.rotation.z = 2.2 - reading[i] * 4.4;
        const out = ramp(reading[i], 0.72, 0.82);
        g.pin.shift("white", "red", out);
        g.bezel.shift("blue", "red", out, 0.3 * out);
        g.g.scale.setScalar(1 + 0.18 * out);
        g.tag.set(GAUGES[i][0], out > 0.5 ? "red" : "second", out > 0.5 ? "alert" : "none").fade(1 - (id === "result" ? shown(0.3) : 0));
      });

      // ---- words
      const overGhost: V3 = [at[0], at[1] + 0.065, at[2]];
      score.fade(id === "result" ? shown(1) : 0);
      score.scale.setScalar(0.7 + 0.3 * (id === "result" ? pop(s, 1) : 1));
      if (id === "problem") {
        say(main, [-0.05, 0.45, 0], "no authentication", shown(1.2), "orange", "alert");
        say(second, overGhost, "never there", shown(4), "red", "cross");
      }
      if (id === "cast") {
        say(main, [-0.04, 0.17, 0.06], "27 € receiver", shown(0.8), "blue", "eye");
        say(second, [0.22, 0.47, -0.09], "learned normal flight", shown(6));
      }
      if (id === "normal") {
        say(main, [-0.15, 0.45, 0], "receive only", shown(0.6), "blue", "eye");
        const p = where(0, T);
        say(third, [p[0], p[1] + 0.055, p[2]], "real plane", shown(1, d - 0.4), "green", "check");
        say(second, [0.2, 0.47, -0.09], "inside: passes", shown(4.8), "green", "check");
      }
      if (id === "teleport") {
        say(main, overGhost, "teleport", shown(3.3), "red", "cross");
        say(second, [0.2, 0.47, -0.09], "outside: flagged", shown(5), "red", "cross");
        say(third, [-0.22, 0.45, 0], "simulated ghost", shown(0.8, 5), "grey", "question");
      }
      if (id === "speed") {
        say(main, overGhost, "impossibly fast", shown(3), "red", "cross");
        say(second, [0.2, 0.47, -0.09], "outside: flagged", shown(4.8), "red", "cross");
      }
      if (id === "height") {
        say(main, [at[0] - 0.015, at[1] - 0.062, at[2]], "1,500 ft in 3 s", shown(3), "red", "cross");
        say(second, [0.2, 0.47, -0.09], "outside: flagged", shown(4.8), "red", "cross");
      }
      if (id === "missed") {
        say(main, overGhost, "fake, not noticed", shown(5.2), "red", "cross");
        say(second, [0.2, 0.47, -0.09], "looks normal", shown(5), "orange", "alert");
        say(third, [-0.2, 0.45, 0], "below ~1,100 km/h", shown(1.4), "orange", "alert");
      }
      if (id === "flaw") {
        const p = planes[0].g.position;
        const over: V3 = [p.x, p.y + 0.06, p.z];
        if (s < 6.4) say(main, over, "false alarm", shown(2, 6.4), "red", "cross");
        else say(main, over, "1,500 ft in 30 s", shown(6.8), "green", "check");
        say(second, [0.2, 0.47, -0.09], "climb per second", shown(6.4, 10.4), "green", "check");
        if (s > 10.4) say(second, [0.2, 0.47, -0.09], "still over-sensitive", shown(10.4), "orange", "alert");
      }
      if (id === "result") say(main, [0, 0.475, 0], "same aircraft in both", shown(4), "orange", "alert");
      if (id === "limit") {
        say(main, [-0.13, 0.405, 0], "nothing transmitted", shown(3.4, d - 1.2), "green", "check");
        say(second, [0.2, 0.47, -0.09], "mostly cruise data", shown(1, d - 1.4), "orange", "alert");
        say(third, [-0.02, 0.17, 0.06], "receive only", shown(4.6, d - 1.2), "blue", "eye");
      }
    },
  };
}

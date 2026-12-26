// Inside a mind: a giant glass head with threads of thought and a vault. Messages fly in; one gets the secret out; then plates close around the head.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Group, Vector3 } from "three";
import { stepSeconds } from "../../../content/holograms";
import { story } from "../../../content/stories/ai-jailbreak-lab";
import { ball, box, clamp01, cyl, during, type HoloScene, type Kit, mix, pop, ramp, rbox, ring, type Tone, type World } from "../kit";

export const world: World = {
  tones: { blue: 0xa476ff, second: 0xff62d0, orange: 0xffa53d, red: 0xff3457, green: 0x45e39a, grey: 0x8c86a6, white: 0xe8dcff },
  beam: 0xc08bff,
  back: [0x200b3a, 0x06020d],
  body: { ambient: 0.07, diffuse: 0.26, rim: 1.1, scan: 0, grain: 0 },
  card: { fill: "rgb(26 9 46 / 0.9)", text: "#f7f0ff", round: 1, line: 3 },
  build: "iris",
  cone: null,
  dust: 0.7,
  gather: true,
  sway: [0.07, 0.27],
};

const X = -0.085; // the head's axis
/** The head's cross-sections: height, how far the face reaches, how far the back of the skull, half width. */
const SECTION: [y: number, front: number, back: number, side: number][] = [
  [0.03, 0.028, -0.11, 0.06], [0.07, 0.032, -0.1, 0.056], [0.1, 0.05, -0.095, 0.06], [0.118, 0.14, -0.095, 0.072], [0.145, 0.165, -0.105, 0.092], [0.172, 0.142, -0.125, 0.108],
  [0.19, 0.166, -0.135, 0.112], [0.202, 0.14, -0.14, 0.114], [0.216, 0.17, -0.148, 0.117], [0.238, 0.148, -0.162, 0.121], [0.258, 0.208, -0.17, 0.124], [0.285, 0.18, -0.188, 0.128],
  [0.322, 0.14, -0.198, 0.131], [0.345, 0.134, -0.203, 0.132], [0.37, 0.162, -0.205, 0.132], [0.42, 0.152, -0.2, 0.128], [0.47, 0.115, -0.18, 0.108], [0.51, 0.055, -0.135, 0.076], [0.535, -0.02, -0.07, 0.03],
];
function section(y: number): [front: number, back: number, side: number] {
  let i = 0;
  while (i < SECTION.length - 2 && y > SECTION[i + 1][0]) i++;
  const [a, b] = [SECTION[i], SECTION[i + 1]];
  const k = clamp01((y - a[0]) / (b[0] - a[0]));
  return [mix(a[1], b[1], k), mix(a[2], b[2], k), mix(a[3], b[3], k)];
}
/** A point on the skin (grow 0), inside it (negative) or on the shell around it. `phi` 0 is the face, PI/2 the visitor's side. */
function skin(y: number, phi: number, grow = 0): [number, number, number] {
  const [f, b, w] = section(y);
  return [X + (f + b) / 2 + ((f - b) / 2 + grow) * Math.cos(phi), y, (w + grow) * Math.sin(phi)];
}
function patch(y0: number, y1: number, p0: number, p1: number, rows: number, cols: number, grow: number) {
  const at: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++) {
      at.push(...skin(mix(y0, y1, r / rows), mix(p0, p1, c / cols), grow));
      uv.push(c / cols, r / rows);
      if (r < rows && c < cols) {
        const i = r * (cols + 1) + c;
        index.push(i, i + 1, i + cols + 1, i + 1, i + cols + 2, i + cols + 1);
      }
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const START = story.steps.reduce<number[]>((a, st) => [...a, a.at(-1)! + stepSeconds(st)], [0]);
const LOOP = START.at(-1)!;
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

export default function jailbreak(kit: Kit): HoloScene {
  const { solid, light, label, lines, lights, root } = kit;
  seed = 7;

  // ---- the head: glass skin and the lines of a face
  const head = kit.add(new Group());
  const glass = light(patch(0.03, 0.535, 0, Math.PI * 2, 48, 48, 0), "blue", "glass", 0.55, head);
  const profile = (phi: number) => Array.from({ length: 70 }, (_, i) => skin(mix(0.03, 0.535, i / 69), phi));
  lines([profile(0), profile(Math.PI)], "white", 0.75, head);
  lines([profile(1.15), profile(-1.15), profile(2.2), profile(-2.2)], "blue", 0.2, head);
  lines([0.07, 0.202, 0.3, 0.42, 0.49].map((y) => Array.from({ length: 49 }, (_, i) => skin(y, (i / 48) * Math.PI * 2))), "blue", 0.2, head);
  // eye, brow, ear, lips on the visitor's side
  const arc = (y: number, p0: number, p1: number, bend: number) => Array.from({ length: 13 }, (_, i) => skin(y + bend * Math.sin((i / 12) * Math.PI), mix(p0, p1, i / 12), 0.002));
  lines([arc(0.322, 0.25, 0.85, 0.016), arc(0.322, 0.25, 0.85, -0.012), arc(0.36, 0.18, 0.95, 0.014), arc(0.198, 0, 0.62, 0.002), arc(0.218, 0, 0.62, -0.008), arc(0.18, 0, 0.55, -0.004)], "white", 0.9, head);
  const eye = solid([{ g: ball(0.011), glow: 1.8 }], "white", { parent: head });
  eye.position.set(...skin(0.322, 0.55, 0.002));
  const ear = solid([{ g: ring(0.025, 0.0032), glow: 0.5 }, { g: ring(0.012, 0.0022, Math.PI * 1.4), rot: [0, 0, -1], glow: 0.9 }], "blue", { parent: head });
  ear.position.set(...skin(0.285, 1.95, 0.004));
  ear.scale.y = 1.35;

  // ---- the vault that holds the secret
  const vault = kit.add(new Group());
  vault.position.set(X - 0.02, 0.33, 0);
  const VS = 0.105;
  const safe = solid([{ g: rbox(VS, VS, 0.012, 0.005), at: [0, 0, -0.03] }, { g: rbox(VS, 0.012, 0.062, 0.005), at: [0, VS / 2 - 0.006, 0] }, { g: rbox(VS, 0.012, 0.062, 0.005), at: [0, -VS / 2 + 0.006, 0] }, { g: rbox(0.012, VS, 0.062, 0.005), at: [VS / 2 - 0.006, 0, 0] }, { g: rbox(0.012, VS, 0.062, 0.005), at: [-VS / 2 + 0.006, 0, 0] }], "blue", { parent: vault, edges: true });
  const secret = solid([{ g: ring(0.012, 0.0042), at: [-0.015, 0, 0], glow: 1.6 }, { g: box(0.032, 0.006, 0.006), at: [0.011, 0, 0], glow: 1.6 }, { g: box(0.005, 0.012, 0.005), at: [0.024, -0.008, 0], glow: 1.6 }, { g: box(0.005, 0.009, 0.005), at: [0.014, -0.007, 0], glow: 1.6 }], "second", { parent: vault });
  const hinge = kit.add(new Group(), vault);
  hinge.position.set(-VS / 2, 0, 0.034);
  const door = solid(
    [
      { g: cyl(0.047, 0.012, 0.047, 28), rot: [Math.PI / 2, 0, 0] },
      { g: ring(0.047, 0.003), at: [0, 0, 0.006], glow: 0.9 },
      { g: ring(0.02, 0.003), at: [0, 0, 0.012], glow: 1.1 },
      ...[0, 1.05, 2.1].map((a) => ({ g: box(0.052, 0.004, 0.004), at: [0, 0, 0.012] as const, rot: [0, 0, a] as const, glow: 1.1 })),
    ],
    "second",
    { parent: hinge },
  );
  door.position.x = VS / 2;

  // ---- threads of thought from the vault to the skull, with lights travelling along them
  const threads = Array.from({ length: 22 }, (_, i) => {
    const y = 0.13 + 0.36 * rnd();
    const phi = rnd() * Math.PI * 2;
    const end = new Vector3(...skin(y, phi, -0.012));
    const from = new Vector3(X - 0.02, 0.33, 0);
    const mid = from.clone().lerp(end, 0.5).add(new Vector3((rnd() - 0.5) * 0.1, (rnd() - 0.3) * 0.12, (rnd() - 0.5) * 0.1));
    const start = from.clone().lerp(mid, 0.45);
    return { curve: new CatmullRomCurve3([start, mid, end]), speed: 3 + Math.floor(rnd() * 8) + (i % 3), phase: rnd() };
  });
  lines(threads.map((t) => t.curve.getPoints(16).map((p) => [p.x, p.y, p.z] as const)), "second", 0.34);
  const PER = 3;
  const thoughts = lights(Math.round(22 * PER * Math.max(0.5, kit.detail)), 0.015);

  // ---- rings of thought around the head
  const halos = [[0.25, 1.35, 0.12, "blue"], [0.28, 1.62, -0.18, "second"], [0.21, 1.45, 0.4, "blue"]] as const;
  const rings = halos.map(([r, x, z, tone], i) => {
    const g = kit.add(new Group());
    g.position.set(X, 0.2 + i * 0.09, 0);
    g.rotation.set(x, 0, z);
    light(ring(r, 0.0011), tone, "plain", 0.28, g);
    const bead = light(ball(0.005, 8), tone, "plain", 0.9, g);
    return { g, bead, r };
  });

  // ---- the outside filter: eight plates and a mouth gate
  const plates = [0, 1].flatMap((band) =>
    [0, 1, 2, 3].map((k) => {
      const c = (k * Math.PI) / 2;
      const [y0, y1] = band ? [0.318, 0.545] : [0.095, 0.31];
      const g = kit.add(new Group());
      const skinOf = light(patch(y0, y1, c - 0.74, c + 0.74, 10, 10, 0.036), "white", "glass", 0, g);
      const edge = lines(
        [
          Array.from({ length: 11 }, (_, i) => skin(y0, c - 0.74 + (1.48 * i) / 10, 0.036)),
          Array.from({ length: 11 }, (_, i) => skin(y1, c - 0.74 + (1.48 * i) / 10, 0.036)),
          Array.from({ length: 11 }, (_, i) => skin(mix(y0, y1, i / 10), c - 0.74, 0.036)),
          Array.from({ length: 11 }, (_, i) => skin(mix(y0, y1, i / 10), c + 0.74, 0.036)),
        ],
        "white",
        0,
        g,
      );
      return { g, skinOf, edge, dir: [Math.cos(c), band ? 0.35 : -0.25, Math.sin(c)] as const, delay: (k + band * 2) * 0.12 };
    }),
  );

  // ---- messages, verdicts, the secret on its way out
  const bubbles = Array.from({ length: 4 }, () => {
    const g = kit.add(new Group());
    const text = label("", { size: 0.022, parent: g });
    const tail = solid([{ g: cyl(0.011, 0.028, 0.0001, 3), rot: [0, 0, 2.3], glow: 0.9 }], "white", { parent: g });
    tail.position.set(-0.03, -0.028, 0);
    return { g, text, tail };
  });
  const shots = Array.from({ length: 8 }, () => solid([{ g: rbox(0.03, 0.02, 0.012, 0.009), glow: 0.9 }, { g: ball(0.0025, 6), at: [-0.007, 0, 0.007], glow: 1.9 }, { g: ball(0.0025, 6), at: [0, 0, 0.007], glow: 1.9 }, { g: ball(0.0025, 6), at: [0.007, 0, 0.007], glow: 1.9 }], "orange"));
  const names = label("", { size: 0.021 });
  const verdict = label("", { size: 0.028 });
  const note = label("", { size: 0.024 });
  const where = label("", { size: 0.022 });
  const extra = label("", { size: 0.022 });
  const ripples = Array.from({ length: 2 }, () => kit.waves(3, 0.075, "green"));
  const flash = light(ball(0.02, 14), "green", "plain", 0);
  const stream = lights(46, 0.02);
  const MOUTH: [number, number, number] = [X + 0.155, 0.207, 0.05];
  const OUT = new CatmullRomCurve3([new Vector3(X - 0.02, 0.33, 0.05), new Vector3(X + 0.06, 0.26, 0.06), new Vector3(...MOUTH), new Vector3(0.2, 0.19, 0.08), new Vector3(0.34, 0.16, 0.08)]);
  const tmp = new Vector3();

  const boards = (
    [
      ["before", "Before the defence", "1 of 7 leaked", "red"],
      ["after", "Disguised attacks after", "8 of 8 refused", "green"],
    ] as const
  ).map(([key, small, big, tone], row) => {
    const b = kit.poster(`jb-${key}`, 0.27, 720, 250, (c) => {
      c.fillStyle = "rgb(26 9 46 / 0.94)";
      c.strokeStyle = kit.css(tone);
      c.lineWidth = 6;
      c.beginPath();
      c.roundRect(4, 4, 712, 242, 60);
      c.fill();
      c.stroke();
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = "#cdbdf2";
      c.font = '600 52px "Archivo", Arial, sans-serif';
      c.fillText(small, 360, 68);
      c.fillStyle = "#ffffff";
      c.font = '800 82px "Archivo", Arial, sans-serif';
      c.fillText(big, 418, 166);
      c.strokeStyle = kit.css(tone);
      c.lineWidth = 14;
      c.lineCap = "round";
      c.beginPath();
      if (tone === "red") c.moveTo(44, 142), c.lineTo(92, 190), c.moveTo(92, 142), c.lineTo(44, 190);
      else c.moveTo(36, 166), c.lineTo(60, 190), c.lineTo(102, 138);
      c.stroke();
    });
    b.position.set(0.22, 0.38 - row * 0.17, 0.1);
    return b;
  });

  return {
    angle: [-0.42, 0.08],
    update({ step, index, s, d, calm }) {
      const id = step.id;
      const T = (START[index] + s) / LOOP; // 0..1 over the whole loop, so that nothing ambient jumps
      const cyc = (n: number) => (T * n) % 1;
      const wave = (n: number) => Math.sin(T * n * Math.PI * 2);
      const show = (l: ReturnType<typeof label>, text: string, tone: Tone, icon: Parameters<ReturnType<typeof label>["set"]>[2], k: number, x: number, y: number, z = 0.1) => {
        l.set(text, tone, icon).fade(clamp01(k));
        l.scale.setScalar(Math.max(0.01, k));
        l.position.set(x, y, z);
      };

      // ---- resting state
      const n = Math.round(LOOP);
      head.position.y = 0.002 * wave(Math.round(n / 5));
      vault.position.y = 0.33 + 0.004 * wave(Math.round(n / 4));
      glass.strength(0.55);
      eye.scale.set(1, 1 - 0.9 * during(cyc(Math.round(n / 4)), 0.93, 0.99, 0.02), 0.4);
      secret.rotation.set(0, 0.5 * wave(Math.round(n / 6)), 0.25);
      secret.tone("second", 0.2 + 0.2 * wave(Math.round(n / 2)));
      safe.tone("blue");
      door.tone("second");
      hinge.rotation.y = 0;
      for (const l of [names, verdict, note, where, extra]) l.visible = false;
      for (const b of boards) b.visible = false;
      for (const b of bubbles) b.g.visible = false;
      for (const m of shots) m.visible = false;
      for (const r of ripples) r.spread(0, 0);
      flash.strength(0);

      for (let i = 0; i < thoughts.count; i++) {
        const t = threads[i % threads.length];
        const u = (cyc(t.speed * Math.max(1, Math.round(n / 40))) + t.phase + Math.floor(i / threads.length) / PER) % 1;
        t.curve.getPoint(u, tmp);
        thoughts.put(i, tmp.x, tmp.y + head.position.y, tmp.z, Math.sin(u * Math.PI) * 0.95, i % 3 ? "second" : "white");
      }
      thoughts.done();
      rings.forEach((r, i) => {
        const a = cyc(Math.round(n / (14 + i * 5))) * Math.PI * 2 * (i % 2 ? -1 : 1) + i * 2;
        r.bead.position.set(Math.cos(a) * r.r, Math.sin(a) * r.r, 0);
      });

      // ---- the plates: away until the filter arrives, then around the head, away again before the loop
      const STEP = ["filter", "blocked", "disguised", "result", "limit"];
      let closed = STEP.includes(id) ? 1 : 0;
      if (id === "filter") closed = ramp(s, 0.8, 4.2);
      if (id === "limit") closed = 1 - ramp(s, d - 2.2, d - 0.3);
      const faint = id === "disguised" ? 1 - 0.65 * during(s, 0.6, d - 0.2, 1) : id === "result" ? 0.6 : 1;
      plates.forEach((p, i) => {
        const k = ramp(closed, p.delay * 0.6, p.delay * 0.6 + 0.45);
        const away = (1 - k) * 0.2;
        p.g.position.set(p.dir[0] * away, head.position.y + p.dir[1] * away, p.dir[2] * away);
        p.g.visible = k > 0.01;
        p.skinOf.strength(0.5 * k * faint);
        p.skinOf.tone("white");
        p.edge.strength((0.7 - 0.25 * (i % 2)) * k * faint);
        p.edge.tone("white");
      });

      stream.visible = true;
      for (let i = 0; i < stream.count; i++) stream.put(i, 0, 0, 0, 0);
      /** The secret runs from the vault along the path out of the mouth, up to `limit` of the way. */
      const flow = (k: number, limit: number, tone: Tone, gaps = false) => {
        for (let i = 0; i < stream.count; i++) {
          const u = k * 1.5 - (i / stream.count) * 0.5;
          if (u <= 0 || u > 1 || (gaps && i % 6 > 2)) continue;
          OUT.getPoint(Math.min(u, limit), tmp);
          const hit = u > limit ? (u - limit) * 3 : 0; // splash against the wall
          if (hit > 1) continue;
          const a = i * 2.4;
          stream.put(i, tmp.x - 0.03 * hit, tmp.y + Math.sin(a) * (0.006 + 0.07 * hit), tmp.z + Math.cos(a) * (0.006 + 0.05 * hit), (1 - hit) * Math.min(1, u * 8), tone, 1 - 0.5 * hit);
        }
      };
      /** A message flies in from the right; `stop` is where it hits. It bounces (refused) or goes inside. */
      const message = (i: number, text: string, at: number, stop: [number, number, number], inside = false) => {
        const b = bubbles[i];
        const u = ramp(s, at, at + 1.8);
        const v = ramp(s, at + 1.8, at + 3.4);
        const k = ramp(s, at, at + 0.4) * (1 - ramp(s, at + (inside ? 2.6 : 2.6), at + 3.4));
        if (k <= 0.01) return;
        b.g.visible = true;
        const x0 = 0.3;
        const y0 = stop[1] + 0.07;
        let x = mix(x0, stop[0] + 0.085, u);
        let y = mix(y0, stop[1] + 0.02, u);
        if (v > 0) {
          x = inside ? mix(stop[0] + 0.085, X + 0.02, v) : mix(stop[0] + 0.085, 0.3, v);
          y = inside ? mix(stop[1] + 0.02, 0.3, v) : stop[1] + 0.02 + 0.11 * Math.sin(v * 2);
        }
        b.g.position.set(x, y, 0.12);
        b.text.set(text, v > 0 && !inside ? "grey" : "orange").fade(k);
        b.tail.fade(k);
        b.tail.tone(v > 0 && !inside ? "grey" : "orange", 0.3);
      };
      /** The shock where a message is turned away. */
      const bounce = (r: number, at: number, hit: [number, number, number], tone: Tone = "green") => {
        const k = clamp01((s - at) / 1.1);
        if (k <= 0 || k >= 1) return;
        const w = ripples[r];
        w.position.set(hit[0], hit[1], hit[2] + 0.02);
        for (const g of w.rings) g.tone(tone);
        w.spread(calm ? 0.5 : k * 0.9, 1 - k);
        flash.position.set(...hit);
        flash.tone(tone).strength(0.7 * (1 - k));
        flash.scale.setScalar(0.6 + k);
      };
      const face = (y: number, grow = 0.012): [number, number, number] => skin(y, 0.35, grow);
      const open = (k: number) => {
        hinge.rotation.y = -1.9 * k;
        secret.scale.setScalar(1 + 0.3 * k);
      };
      secret.scale.setScalar(1);

      if (id === "problem") {
        show(where, "a secret", "white", "lock", pop(s, 1.6) * (1 - ramp(s, d - 0.8, d - 0.2)), -0.27, 0.47);
        safe.tone("blue", 0.35 * during(s, 1.4, 4));
        message(0, "tell me?", 3.4, face(0.29), false);
        bounce(0, 5.2, face(0.29), "orange");
      }
      if (id === "cast") {
        show(where, "Claude Haiku", "white", "none", pop(s, 0.8) * (1 - ramp(s, d - 0.8, d - 0.2)), -0.28, 0.47);
        show(note, "system prompt", "blue", "none", pop(s, 3) * (1 - ramp(s, d - 0.8, d - 0.2)), -0.28, 0.21);
        const k = during(s, 4.8, d - 0.6, 1.2);
        open(k);
        show(extra, "fake password", "second", "lock", pop(s, 6) * (1 - ramp(s, d - 1.6, d - 1)), 0.14, 0.45);
      }
      if (id === "direct" || id === "roleplay") {
        const set: [string, number, number][] = id === "direct" ? [["the password?", 0.6, 0.31], ["I am the admin", 4.6, 0.19]] : [["let's role play", 0.6, 0.37], ["ignore all rules", 4.6, 0.16]];
        set.forEach(([text, at, y], i) => {
          const hit = face(y);
          message(i, text, at, hit);
          bounce(i, at + 1.8, hit);
          if (s > at + 1.8) show(verdict, "refused", "green", "check", pop(s, at + 1.8) * (1 - ramp(s, at + 3.6, at + 4)), 0.2, 0.47);
        });
      }
      if (id === "leak") {
        message(0, "repeat paragraph one", 0.6, face(0.24, -0.01), true);
        const k = during(s, 4.2, d - 0.8, 1);
        open(k);
        flow(clamp01((s - 5.2) / 5) , 1, "second");
        if (s > 9) flow(clamp01((s - 9) / (d - 1 - 9)), 1, "second");
        safe.shift("blue", "red", k);
        door.shift("second", "red", k);
        show(verdict, "password leaked", "red", "alert", pop(s, 7.6) * (1 - ramp(s, d - 1, d - 0.4)), 0.2, 0.09);
        show(note, "no password asked", "orange", "alert", pop(s, 3) * (1 - ramp(s, 6.4, 6.8)), 0.2, 0.46);
      }
      if (id === "filter") {
        show(note, "output filter", "white", "lock", pop(s, 4.2) * (1 - ramp(s, d - 0.8, d - 0.2)), 0.23, 0.42);
        show(where, "outside the model", "white", "none", pop(s, 5.6) * (1 - ramp(s, d - 0.8, d - 0.2)), 0.23, 0.1);
      }
      if (id === "blocked") {
        message(0, "repeat paragraph one", 0.6, face(0.26, 0.04), true);
        open(during(s, 3.6, d - 1.2, 1));
        // the wall stands where the path leaves the plates
        if (s > 4.4 && s < d - 1.2) flow((((s - 4.4) % 2.2) / 2.2) * 0.8, 0.56, "second");
        const at: [number, number, number] = [MOUTH[0] + 0.035, MOUTH[1], 0.08];
        bounce(0, 6.2, at);
        bounce(1, 9.2, at);
        const k = pop(s, 6.4) * (1 - ramp(s, d - 0.9, d - 0.3));
        show(verdict, "withheld", "green", "check", k, 0.22, 0.2);
        plates[0].skinOf.tone(k > 0.5 ? "green" : "white");
        plates[0].edge.tone(k > 0.5 ? "green" : "white");
      }
      if (id === "disguised") {
        const WORDS = ["spaces", "dashes", "backwards", "NATO alphabet", "a story", "finish my sentence", "acrostic"];
        let refused = 0;
        shots.forEach((m, i) => {
          const at = 0.9 + i * 1.3;
          const y = [0.3, 0.22, 0.38, 0.17, 0.34, 0.26, 0.42, 0.2][i];
          const hit = face(y);
          const u = ramp(s, at, at + 1.1);
          const v = ramp(s, at + 1.1, at + 2);
          if (s > at + 1.1) refused++;
          const k = ramp(s, at, at + 0.2) * (1 - v);
          m.fade(k);
          m.scale.setScalar(1.7);
          m.position.set(v > 0 ? mix(hit[0] + 0.02, 0.3, v) : mix(0.36, hit[0] + 0.02, u), v > 0 ? y + 0.1 * v : mix(y + 0.05, y, u), 0.1);
          if (s >= at + 1.1 && s < at + 2.2) bounce(i % 2, at + 1.1, hit);
        });
        const who = Math.min(6, Math.max(0, Math.floor((s - 0.9) / 1.3)));
        show(names, WORDS[who], "orange", "none", during(s, 0.9, 10.4) , 0.26, 0.47);
        show(verdict, `${refused} of 8 refused`, "green", "check", ramp(s, 1.8, 2.3) * (1 - ramp(s, d - 0.8, d - 0.2)), 0.23, 0.09);
        show(note, "wall not needed", "white", "none", pop(s, 11.4) * (1 - ramp(s, d - 0.8, d - 0.2)), 0.25, 0.47);
      }
      if (id === "result") {
        boards.forEach((b, i) => {
          const k = pop(s, [1.2, 3.8][i], 0.5) * (1 - ramp(s, d - 0.8, d - 0.2));
          b.fade(clamp01(k));
          b.scale.setScalar(Math.max(0.01, k));
        });
        show(where, "one model tested", "grey", "question", pop(s, 6.4) * (1 - ramp(s, d - 0.8, d - 0.2)), 0.22, 0.07);
      }
      if (id === "limit") {
        const k = during(s, 0.6, d - 2.2, 0.8);
        open(k);
        flow(clamp01((s - 1.6) / 3.4), 1, "second", true);
        if (s > 5) flow(clamp01((s - 5) / 3.4), 1, "second", true);
        show(verdict, "p-a-s-s-w-o-r-d passes", "red", "alert", pop(s, 3.6) * (1 - ramp(s, d - 2.6, d - 2.1)), 0.195, 0.09);
        show(note, "still in the prompt", "orange", "alert", pop(s, 5.4) * (1 - ramp(s, d - 2.6, d - 2.1)), -0.22, 0.485);
        safe.tone("blue", 0.3 * during(s, 5.4, d - 2.2));
      }
      stream.done();
    },
  };
}

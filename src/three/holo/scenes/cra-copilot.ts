// CRA Copilot: an engineer's exploded blueprint. A thermostat comes apart on a drawing sheet inside a huge 24-hour ring.
import { BufferGeometry, Group, type Object3D, RingGeometry } from "three";
import { along, ball, box, cyl, drawIcon, during, type HoloScene, type Kit, mix, pop, ramp, rbox, ring, type Tone, type World } from "../kit";

export const world: World = {
  tones: { blue: 0x86a8f0, second: 0xf2c65a, orange: 0xff7a1f, red: 0xff3d4a, green: 0x3fdc8a, grey: 0x8290b4, white: 0xf5f8ff },
  beam: 0xf2c65a,
  back: [0x0a1d3e, 0x030916],
  body: { ambient: 0.035, diffuse: 0.075, rim: 0.75, scan: 0, grain: 0.18 },
  card: { fill: "rgb(9 24 60 / 0.94)", text: "#f5f8ff", round: 0, line: 3 },
  build: "own",
  cone: [0.34, 0.22, 4],
  dust: 0.2,
  gather: false,
  sway: [0.018, 0.3],
};
type V = [number, number, number];
const CY = 0.262; // centre of the thermostat and of the ring
const R = 0.262;
const SEG = 240;
const GOLD = "#f2c65a";
const INK = "#f5f8ff";

export default function cra(kit: Kit): HoloScene {
  const { solid, light, label, lines, lights, panel, path } = kit;

  // ---- the drawing sheet: grid, double frame, title block
  const sheet = solid([{ g: box(0.8, 0.004, 0.44), at: [0, -0.004, 0.0] }], "grey");
  const grid: V[][] = [];
  for (let i = -15; i <= 15; i++) grid.push([[i * 0.025, 0, -0.2], [i * 0.025, 0, 0.2]]);
  for (let i = -8; i <= 8; i++) grid.push([[-0.38, 0, i * 0.025], [0.38, 0, i * 0.025]]);
  const gridLines = lines(grid, "blue", 0.14);
  const rect = (x: number, z: number): V[] => [[-x, 0.001, -z], [x, 0.001, -z], [x, 0.001, z], [-x, 0.001, z], [-x, 0.001, -z]];
  const border = lines([rect(0.385, 0.205), rect(0.398, 0.218)], "second", 0.8);
  const titleBlock = panel(0.3, 620, 190);
  titleBlock.rotation.x = -Math.PI / 2;
  titleBlock.position.set(0.22, 0.003, 0.135);
  titleBlock.show("title", (c) => {
    c.fillStyle = "rgb(9 24 60 / 0.95)";
    c.fillRect(0, 0, 620, 190);
    c.strokeStyle = GOLD;
    c.lineWidth = 5;
    c.strokeRect(3, 3, 614, 184);
    c.beginPath();
    c.moveTo(0, 96), c.lineTo(620, 96), c.moveTo(390, 96), c.lineTo(390, 190);
    c.stroke();
    c.fillStyle = INK;
    c.font = '800 58px "Archivo", sans-serif';
    c.fillText("CRA COPILOT", 24, 70);
    c.font = '700 30px "B612 Mono", monospace';
    c.fillText("THERMOSTAT", 24, 140);
    c.fillText("(fictional)", 24, 176);
    c.fillText("SHEET 1/1", 410, 156);
  });

  // ---- the huge 24-hour ring: ticks, numbers, and the time that is left as a gold arc
  const clock = kit.add(new Group());
  clock.position.set(0, CY, -0.085);
  const at = (hour: number, r: number): V => {
    const a = (hour / 24) * Math.PI * 2;
    return [Math.sin(a) * r, Math.cos(a) * r, 0];
  };
  const circle = (r: number) => Array.from({ length: 97 }, (_, i) => at(i / 4, r));
  const dial = lines(
    [circle(R), circle(R - 0.022), ...Array.from({ length: 96 }, (_, i) => [at(i / 4, R - 0.022), at(i / 4, R - (i % 4 ? 0.017 : i % 24 ? 0.01 : 0))])],
    "blue",
    0.5,
    clock,
  );
  const arc = light(new RingGeometry(R - 0.019, R - 0.004, SEG, 1, Math.PI / 2, Math.PI * 2), "second", "plain", 0.6, clock);
  arc.scale.x = -1; // clockwise from twelve
  const hand = solid([{ g: box(0.007, 0.05, 0.006), glow: 1.4 }], "second", { parent: clock });
  const numbers = [0, 6, 12, 18].map((h) => {
    const p = panel(0.04, 120, 70, clock);
    p.position.set(...at(h, R - 0.042));
    return p.show(`hour-${h}`, (c) => {
      c.fillStyle = GOLD;
      c.font = '700 50px "B612 Mono", monospace';
      c.textAlign = "center";
      c.fillText(h ? String(h) : "24", 60, 54);
    });
  });
  numbers[0].visible = false; // the readout stands there
  const readout = label("", { size: 0.026, mono: true });
  readout.position.set(0, CY + R - 0.012, -0.06);

  // ---- the thermostat: back plate, circuit board with four software parts, face with the dial
  const asm = kit.add(new Group());
  const layer = () => {
    const g = new Group();
    asm.add(g);
    return g;
  };
  const back = layer();
  const board = layer();
  const face = layer();
  const corners = [-1, 1].flatMap((x) => [-1, 1].map((y) => [x, y] as const));
  const backPlate = solid(
    [
      { g: rbox(0.15, 0.15, 0.016, 0.022) },
      { g: ring(0.034, 0.003), at: [0, 0, 0.01], glow: 0.5 },
      ...corners.map(([x, y]) => ({ g: ring(0.007, 0.002), at: [x * 0.053, y * 0.053, 0.01] as V, glow: 0.6 })),
    ],
    "blue",
    { parent: back, edges: true },
  );
  const pcb = solid(
    [
      { g: rbox(0.222, 0.218, 0.008, 0.014) },
      ...corners.map(([x, y]) => ({ g: ring(0.006, 0.0016), at: [x * 0.096, y * 0.094, 0.006] as V, glow: 0.7 })),
      // traces to the parts
      { g: box(0.12, 0.0018, 0.001), at: [0, 0, 0.005], glow: 0.55 },
      { g: box(0.0018, 0.12, 0.001), at: [0, 0, 0.005], glow: 0.55 },
    ],
    "blue",
    { parent: board, edges: true },
  );
  const faceBody = solid([{ g: rbox(0.155, 0.155, 0.024, 0.028) }, { g: ring(0.056, 0.006), at: [0, 0, 0.014], glow: 0.55 }], "blue", { parent: face, edges: true });
  const screen = panel(0.104, 256, 256, face);
  screen.position.z = 0.016;
  screen.show("screen", (c) => {
    c.fillStyle = "rgb(8 20 48 / 0.96)";
    c.beginPath();
    c.arc(128, 128, 122, 0, 7);
    c.fill();
    c.strokeStyle = GOLD;
    c.lineWidth = 5;
    for (let i = 0; i <= 30; i++) {
      const a = Math.PI * (0.75 + (i / 30) * 1.5);
      c.beginPath();
      c.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92);
      c.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
      c.stroke();
    }
    c.fillStyle = INK;
    c.textAlign = "center";
    c.font = '300 76px "Archivo", sans-serif';
    c.fillText("21°", 134, 154);
  });

  const CHIPS: [number, number][] = [[-0.054, 0.052], [0.054, 0.052], [-0.054, -0.052], [0.054, -0.052]];
  const chips = CHIPS.map(([x, y]) => {
    const g = new Group();
    g.position.set(x, y, 0.016);
    board.add(g);
    const body = solid(
      [
        { g: rbox(0.07, 0.056, 0.018, 0.004) },
        ...[-0.02, -0.007, 0.007, 0.02].flatMap((px) => [-1, 1].map((s) => ({ g: box(0.005, 0.01, 0.004), at: [px, s * 0.033, -0.005] as V, glow: 0.5 }))),
        { g: box(0.042, 0.003, 0.001), at: [0, 0.008, 0.01], glow: 0.7 },
        { g: box(0.028, 0.003, 0.001), at: [-0.007, -0.004, 0.01], glow: 0.7 },
      ],
      "blue",
      { parent: g, edges: true },
    );
    const badge = label("", { size: 0.022, parent: g });
    badge.position.set(0.026, -0.018, 0.03);
    return Object.assign(g, { body, badge });
  });
  // one reading slot below the board, with a leader line to the part it talks about
  const SLOT: V = [0, 0.092, 0.1];
  const verdict = label("", { size: 0.028 });
  verdict.position.set(...SLOT);
  const leaders = CHIPS.map(([x, y]) => lines([[[x, CY + y - 0.03, 0.03], [x * 1.9, CY + y - 0.05, 0.08], [x * 0.5, 0.115, 0.1]]], "second", 0.9));

  // ---- measurement lines of the exploded view
  const head = (x: number, y: number, dir: number): V[] => [[x + dir * 0.012, y + 0.006, 0], [x, y, 0], [x + dir * 0.012, y - 0.006, 0]];
  const dim = (a: number, b: number, y: number): V[][] => [[[a, y, 0], [b, y, 0]], head(a, y, 1), head(b, y, -1), [[a, y - 0.012, 0], [a, y + 0.03, 0]], [[b, y - 0.012, 0], [b, y + 0.03, 0]]];
  const measures = lines([...dim(-0.235, -0.111, 0.146), ...dim(0.111, 0.235, 0.146), [[-0.16, CY, 0], [-0.111, CY, 0]], [[0.111, CY, 0], [0.16, CY, 0]]], "second", 0.9);
  const partNames = ([["back plate", -0.238], ["software parts", 0], ["display", 0.238]] as const).map(([text, x]) => {
    const l = label(text, { tone: "second", size: 0.018 });
    l.position.set(x, x ? 0.122 : 0.398, x ? 0.02 : 0.04);
    return l;
  });

  // ---- the two public sources and the way their data flows to the board
  const source = (x: number, name: string) => {
    const g = new Group();
    g.position.set(x, 0.43, 0);
    kit.root.add(g);
    const body = solid(
      [{ g: box(0.072, 0.052, 0.03) }, ...[-0.012, 0.004, 0.02].map((y) => ({ g: box(0.05, 0.004, 0.002), at: [0, y - 0.004, 0.016] as V, glow: 0.9 }))],
      "blue",
      { parent: g, edges: true },
    );
    const tag = label(name, { size: 0.021, parent: g });
    tag.position.set(0, -0.047, 0.03);
    const way: V[] = [[x * 0.87, 0.43, 0], [x * 0.6, 0.425, 0.05], [x * 0.3, 0.36, 0.06]];
    const flow = path(way, "second", 0.55, 0.0014);
    return Object.assign(g, { body, tag, flow, way });
  };
  const osv = source(-0.325, "OSV");
  const kev = source(0.325, "CISA KEV");
  const data = lights(16, 0.016);
  const cut = label("", { tone: "red", icon: "cross", size: 0.025 });
  cut.position.set(0.02, 0.432, 0.06);

  // ---- the draft, the approved sentences, the fact checker
  const draft = panel(0.19, 380, 470);
  const FACTS = ["log4j-core 2.14.1", "CVE-2021-44228", "listed in CISA KEV"];
  const page = (n: number) => (c: CanvasRenderingContext2D) => {
    c.fillStyle = "#eef2fb";
    c.fillRect(0, 0, 380, 470);
    c.strokeStyle = "#13306b";
    c.lineWidth = 6;
    c.strokeRect(12, 12, 356, 446);
    c.fillStyle = "#0b1f4d";
    c.font = '800 37px "Archivo", sans-serif';
    c.fillText("EARLY WARNING", 32, 66);
    c.font = '700 26px "B612 Mono", monospace';
    c.fillText("DRAFT  DE + EN", 32, 104);
    FACTS.forEach((f, i) => {
      if (n <= i) return;
      c.font = '700 27px "B612 Mono", monospace';
      c.fillStyle = "#0b1f4d";
      c.fillText(f, 32, 158 + i * 54);
      if (n >= 5 + i) drawIcon(c, "check", 346, 149 + i * 54, 13, "#148a4c");
    });
    if (n >= 4) {
      c.fillStyle = "#f2c65a";
      c.fillRect(28, 318, 324, 112);
      c.fillStyle = "#0b1f4d";
      c.font = '650 27px "Archivo", sans-serif';
      c.fillText("approved sentence,", 44, 362);
      c.fillText("word for word", 44, 400);
      if (n >= 8) drawIcon(c, "check", 326, 374, 18, "#148a4c");
    }
  };
  const slips = [0, 1, 2].map((i) => {
    const p = panel(0.115, 250, 62);
    return p.show(`slip-${i}`, (c) => {
      c.fillStyle = i === 1 ? GOLD : "rgb(150 170 215 / 0.9)";
      c.fillRect(0, 0, 250, 62);
      c.fillStyle = "#0b1f4d";
      for (const [y, w] of [[18, 200], [38, 150 + i * 20]]) c.fillRect(18, y, w, 8);
    });
  });
  const aiTag = label("AI only chooses", { tone: "second", size: 0.022 });
  const checkTag = label("fact checker", { tone: "orange", icon: "eye", size: 0.022 });
  const loupe = lines([[[-0.11, 0, 0], [0.11, 0, 0]], [[-0.11, 0.012, 0], [-0.11, -0.012, 0]], [[0.11, 0.012, 0], [0.11, -0.012, 0]]], "orange", 1);
  const invented = label("invented line", { tone: "red", icon: "cross", size: 0.022 });

  // ---- the person, drawn like a figure on a plan, and the approval form
  const man = kit.add(new Group());
  man.position.set(0.3, 0.05, 0.06);
  const loop = (r: number, x: number, y: number, from = 0, to = Math.PI * 2): V[] => Array.from({ length: 25 }, (_, i) => [x + Math.cos(from + ((to - from) * i) / 24) * r, y + Math.sin(from + ((to - from) * i) / 24) * r, 0]);
  const figure = lines(
    [loop(0.026, 0, 0.19), loop(0.052, 0, 0.1, 0, Math.PI), [[-0.052, 0.1, 0], [-0.052, 0.02, 0]], [[0.052, 0.1, 0], [0.052, 0.02, 0]], [[-0.052, 0.02, 0], [0.052, 0.02, 0]], [[-0.025, 0.02, 0], [-0.025, -0.04, 0]], [[0.025, 0.02, 0], [0.025, -0.04, 0]]],
    "white",
    1,
    man,
  );
  const fields = ["case ID", "\"yes\"", "name"].map((name, i) => {
    const off = label(name, { tone: "grey", size: 0.022 });
    const on = label(name, { tone: "green", icon: "check", size: 0.022 });
    for (const l of [off, on]) l.position.set(0.16, 0.345 - i * 0.058, 0.09);
    return { off, on };
  });
  const platform = label("ENISA platform", { tone: "blue", size: 0.02 });
  platform.position.set(0.27, 0.505, 0.02);
  const noSend = label("no send function", { tone: "second", icon: "lock", size: 0.022 });
  noSend.position.set(0.02, 0.092, 0.1);
  const byHand = label("sent by hand", { tone: "green", icon: "check", size: 0.024 });

  // ---- result and limit cards
  const card = (key: string, big: string, small: string, tone: Tone, icon: "check" | "none") =>
    kit.poster(key, 0.225, 560, 290, (c) => {
      c.fillStyle = "rgb(9 24 60 / 0.96)";
      c.fillRect(0, 0, 560, 290);
      c.strokeStyle = kit.css(tone);
      c.lineWidth = 6;
      c.strokeRect(4, 4, 552, 282);
      c.lineWidth = 2;
      c.strokeRect(18, 18, 524, 254);
      c.fillStyle = INK;
      c.textAlign = "center";
      c.font = '800 104px "Archivo", sans-serif';
      c.fillText(big, 280, 142);
      c.font = '650 44px "Archivo", sans-serif';
      c.fillText(small, icon === "none" ? 280 : 306, 228);
      if (icon !== "none") drawIcon(c, icon, 306 - c.measureText(small).width / 2 - 34, 212, 22, kit.css(tone));
    });
  const boards = [card("tests", "1,450", "tests pass", "green", "check"), card("hours", "4 h", "checks again", "second", "none"), card("strix", "11", "pentest findings", "blue", "none")];
  boards.forEach((b, i) => b.position.set([-0.25, 0, 0.25][i], 0.27, 0.12));
  const none = label("0 critical, 0 high", { tone: "green", icon: "check", size: 0.022 });
  none.position.set(0.25, 0.17, 0.12);
  const limits = ([["fictional product", "grey"], ["PyPI and Maven only", "grey"], ["not legal advice", "orange"]] as const).map(([t, tone], i) => {
    const l = label(t, { tone, icon: tone === "grey" ? "question" : "alert", size: 0.022 });
    l.position.set([-0.22, 0.2, 0][i], [0.11, 0.11, 0.065][i], 0.11);
    return l;
  });
  const exploited = label("actively exploited", { tone: "red", icon: "alert", size: 0.026 });
  const entered = label("time entered", { tone: "second", icon: "person", size: 0.022 });

  const solids = [sheet, backPlate, pcb, faceBody, osv.body, kev.body, hand, ...chips.map((c) => c.body)];
  const gridCount = gridLines.geometry.attributes.position.count;
  const dialCount = dial.geometry.attributes.position.count;
  const STEPS = ["problem", "cast", "safe", "unknown", "incomplete", "hit", "draft", "approve", "fix", "result", "limit"];

  const pose = (e: number) => {
    back.position.set(-0.235 * e, CY, mix(-0.022, 0, e));
    board.position.set(0, CY, 0);
    face.position.set(0.238 * e, CY, mix(0.042, 0, e));
    const s = mix(1.45, 1, e);
    back.scale.setScalar(s);
    face.scale.setScalar(s);
  };
  const showArc = (from: number, to: number) => {
    const a = Math.round(from * SEG);
    (arc.geometry as BufferGeometry).setDrawRange(a * 6, Math.max(0, Math.round(to * SEG) - a) * 6);
  };
  const pulse = (o: Object3D, k: number) => {
    o.visible = k > 0.01;
    o.scale.setScalar(Math.max(0.01, k));
  };

  // what update() last chose, for build() to dim while the scene opens or folds away
  let elapsedNow = 0;
  let apartNow = 0;
  let srcNow = 0;
  return {
    angle: [-0.07, 0.2],
    update({ step, index, s, d }) {
      const id = step.id;
      const past = (name: string) => index > STEPS.indexOf(name);
      const end = 1 - ramp(s, d - 0.7, d);
      const u = s / d; // whole cycles per step, so that moving things never jump at a step change
      const breathe = Math.sin(u * Math.PI * 2 * Math.max(1, Math.round(d / 3)));

      // ---- how far apart, and how long ago the time was entered (hours)
      const open = id === "problem" ? 0 : id === "cast" ? ramp(s, 0.4, 3) : id === "limit" ? 1 - ramp(s, d - 3, d - 0.6) : 1;
      pose(open);
      const elapsed = id === "hit" ? 2 * ramp(s, 7.4, d) : id === "draft" ? 2 + 3.5 * (s / d) : id === "approve" ? 5.5 + 1.5 * ramp(s, 0, 8.6) : id === "fix" ? 7 * (1 - ramp(s, 0, 1.8)) : 0;
      elapsedNow = elapsed;
      const running = id === "draft" || (id === "hit" && s > 7.4) || (id === "approve" && s < 8.6);
      const sent = id === "approve" ? ramp(s, 8.6, 9) : 0;

      // ---- resting state
      for (const x of solids) x.fade(1);
      asm.scale.setScalar(1);
      asm.position.set(0, 0, 0);
      clock.scale.set(1, 1, 1);
      showArc(elapsed / 24, 1);
      arc.tone(sent > 0.5 ? "green" : "second").strength(running ? 0.85 : 0.5);
      hand.tone(sent > 0.5 ? "green" : "second", 0.3);
      hand.position.set(...at(elapsed, R - 0.011));
      hand.rotation.z = -(elapsed / 24) * Math.PI * 2;
      dial.strength(0.5);
      gridLines.strength(0.14);
      gridLines.geometry.setDrawRange(0, gridCount);
      dial.geometry.setDrawRange(0, dialCount);
      border.strength(0.8);
      titleBlock.fade(1);
      for (const n of numbers.slice(1)) n.fade(1);
      const left = Math.ceil(24 - elapsed - 0.001);
      if (elapsed < 0.01) readout.set("24 h", "second", "none");
      else readout.set(`${left} h left`, sent > 0.5 ? "green" : "second", sent > 0.5 ? "check" : "none");
      readout.fade(1);

      faceBody.tone("blue");
      backPlate.tone("blue");

      // ---- the parts and what is known about each
      const known: [Tone, "check" | "cross" | "question", number][] = [
        ["green", "check", id === "safe" ? pop(s, 6.4) : past("safe") ? 1 : 0],
        ["red", "cross", id === "hit" ? pop(s, 3) : past("hit") ? 1 : 0],
        ["grey", "question", id === "unknown" ? pop(s, 3.6) : past("unknown") ? 1 : 0],
        ["grey", "question", id === "fix" ? pop(s, 6.6) : past("fix") ? 1 : 0],
      ];
      const gone = id === "limit" ? 1 - ramp(s, d - 3.6, d - 2.6) : 1;
      chips.forEach((c, i) => {
        const [tone, icon, k] = known[i];
        c.position.z = 0.016;
        c.body.shift("blue", tone, k * gone, 0.35 * k * gone);
        c.badge.set("", tone, icon).fade(k * gone);
        pulse(c.badge, k * gone);
        c.scale.setScalar(1);
        leaders[i].strength(0);
      });
      const lookAt = (i: number, a: number, b: number, tone: Tone = "orange") => {
        const k = during(s, a, b, 0.4);
        if (k <= 0) return;
        chips[i].position.z = 0.016 + 0.05 * k;
        chips[i].scale.setScalar(1 + 0.15 * k);
        chips[i].body.shift("blue", tone, k, 0.3 * k);
        leaders[i].strength(0.9 * k);
      };
      const say = (text: string, tone: Tone, icon: "check" | "cross" | "question" | "alert", a: number, b = d - 0.2) => {
        verdict.set(text, tone, icon).fade(during(s, a, b, 0.25));
        pulse(verdict, pop(s, a) * (1 - ramp(s, b - 0.3, b)));
      };

      verdict.visible = false;
      const src = id === "problem" ? 0 : id === "cast" ? ramp(s, 4.6, 5.6) : id === "result" ? 1 - ramp(s, 0, 0.6) : id === "limit" ? 0 : 1;
      for (const g of [osv, kev]) {
        g.body.fade(src);
        g.body.tone("blue");
        g.tag.set(g === osv ? "OSV" : "CISA KEV", "blue").fade(src);
        g.flow.strength(0.4 * src).flow(u * Math.round(d * 1.2));
      }
      cut.visible = false;
      /** small packets of data travelling from the sources */
      const stream = (kevTo = 1) => {
        for (let i = 0; i < 16; i++) {
          const g = i < 8 ? osv : kev;
          const p = (((i % 8) / 8 + u * Math.round(d * 0.35)) % 1 + 1) % 1;
          const [a, b, c] = g.way;
          const t = p * 2;
          const q = t < 1 ? a : b;
          const r = t < 1 ? b : c;
          const f = t % 1;
          const seen = i < 8 || p < kevTo ? 1 : 0;
          data.put(i, mix(q[0], r[0], f), mix(q[1], r[1], f), mix(q[2], r[2], f), src * seen * Math.min(1, 6 * p * (1 - p)), "second");
        }
        data.done();
      };
      stream();

      const apart = id === "cast" ? ramp(s, 2.4, 3.6) : id === "problem" ? 0 : id === "result" ? 1 - ramp(s, 0, 0.6) : id === "limit" ? ramp(s, 0.6, 1.4) * (1 - ramp(s, d - 3.6, d - 2.8)) : 1;
      apartNow = apart * (id === "draft" || id === "approve" ? 0.25 : 1);
      srcNow = src;
      measures.strength(0.75 * apartNow);
      measures.geometry.setDrawRange(0, id === "cast" ? 2 * Math.round(ramp(s, 2.6, 4.4) * 12) : 24);
      partNames.forEach((l, i) => l.fade(id === "cast" ? during(s, 3 + i * 0.5, d - 0.3) : 0));

      // ---- things that belong to one step
      for (const l of [exploited, entered, aiTag, checkTag, invented, platform, noSend, byHand, none, ...limits, draft, ...slips, ...boards]) l.visible = false;
      for (const f of fields) f.off.visible = f.on.visible = false;
      loupe.strength(0);
      figure.strength(0);

      if (id === "problem") {
        // the law: one signal from outside, and a day to answer it
        const hit = during(s, 2.6, d - 0.8, 0.5);
        faceBody.shift("blue", "red", hit, 0.25 * hit);
        exploited.set("actively exploited").fade(hit);
        exploited.position.set(0, 0.092, 0.11);
        pulse(exploited, pop(s, 2.6) * (1 - ramp(s, d - 1.2, d - 0.8)));
        dial.strength(0.5 + 0.4 * during(s, 5, d - 0.6, 1));
        arc.strength(0.5 + 0.35 * during(s, 5, d - 0.6, 1));
      }
      if (id === "safe") {
        lookAt(0, 1, 7.6);
        if (s > 6.4) lookAt(0, 1, 7.6, "green");
        say("no known match", "green", "check", 6.4);
      }
      if (id === "unknown") {
        lookAt(2, 0.8, d - 0.4, s > 3.6 ? "grey" : "orange");
        say(s < 3.6 ? "no identifier" : "UNKNOWN: ask a person", "grey", "question", 1.4);
      }
      if (id === "incomplete") {
        const broke = ramp(s, 2.4, 3) * (1 - ramp(s, d - 1, d - 0.3));
        stream(1 - 0.55 * broke);
        kev.flow.strength(0.4 * (1 - 0.75 * broke));
        kev.body.shift("blue", "red", broke, 0.3 * broke);
        kev.tag.set("CISA KEV", broke > 0.5 ? "red" : "blue");
        cut.set("download failed").fade(broke);
        pulse(cut, pop(s, 2.6) * (1 - ramp(s, d - 1, d - 0.5)));
        say("RESULT INCOMPLETE", "red", "alert", 4.2);
        for (const i of [1, 3]) lookAt(i, 4, d - 0.5);
      }
      if (id === "hit") {
        lookAt(1, 0.8, d - 0.3, s > 3 ? "red" : "orange");
        say("log4j-core 2.14.1", "red", "cross", 2.2);
        const k = during(s, 5.8, 9.6);
        entered.fade(k);
        entered.position.set(0, 0.435, 0.06);
        pulse(entered, pop(s, 5.8) * (1 - ramp(s, 9, 9.6)));
      }
      // the draft lies over the board; while approving it stands on the left and then leaves by hand
      if (id === "draft" || id === "approve") {
        const inD = id === "draft";
        const k = inD ? ramp(s, 0.2, 1.2) : 1;
        const lines_ = inD ? Math.floor(clampStep((s - 1.4) / 1.1)) : 8;
        draft.show(`page-${lines_}`, page(lines_)).fade(k);
        const move = inD ? 0 : ramp(s, 0.2, 1.4);
        draft.position.set(mix(0, -0.1, move), 0.262, 0.1);
        draft.scale.setScalar(Math.max(0.01, k));
        draft.visible = k > 0.01;
        for (const c of chips) c.badge.visible = false;
        for (const x of [backPlate, faceBody]) x.fade(1 - 0.55 * k);
        screen.fade(1 - 0.55 * k);
      } else screen.fade(1);
      if (id === "draft") {
        const pick = ramp(s, 4, 5.4);
        slips.forEach((p, i) => {
          p.fade(during(s, 1.6 + i * 0.2, i === 1 ? 5.5 : 7));
          p.position.set(-0.215, 0.32 - i * 0.045, 0.11);
          if (i === 1) along(p, pick, [-0.215, 0.275, 0.11], [-0.14, 0.215, 0.13], [-0.004, 0.192, 0.11]);
        });
        aiTag.fade(during(s, 1.8, 7));
        aiTag.position.set(-0.22, 0.17, 0.11);
        const scan = ramp(s, 6.4, 10.4);
        loupe.position.set(0, mix(0.325, 0.19, scan), 0.112);
        loupe.strength(during(s, 6.2, 10.8));
        checkTag.fade(during(s, 6.2, d - 0.3));
        checkTag.position.set(0.215, 0.215, 0.11);
        const bad = during(s, 9.4, d - 0.3);
        invented.fade(bad);
        along(invented, ramp(s, 10.6, 12.2), [0.15, 0.17, 0.12], [0.2, 0.15, 0.12], [0.27, 0.1, 0.12]);
      }
      if (id === "approve") {
        const k = ramp(s, 0.6, 1.6) * end;
        figure.strength(k);
        fields.forEach((f, i) => {
          const on = s > 2.6 + i * 1.5;
          const fade = during(s, 1.2 + i * 0.2, 8.6);
          (on ? f.on : f.off).fade(fade);
        });
        const go = ramp(s, 8.6, 10.4);
        if (go > 0) {
          along(draft, go, [-0.1, 0.262, 0.1], [0.13, 0.26, 0.13], [0.27, 0.45, 0.05]);
          draft.scale.setScalar(mix(1, 0.2, go));
          draft.fade(1 - ramp(s, 10.2, 10.7));
        }
        platform.fade(during(s, 7.6, d - 0.3));
        byHand.fade(during(s, 10.4, d - 0.3));
        byHand.position.set(0.02, 0.425, 0.1);
        noSend.fade(during(s, 9.6, d - 0.3));
      }
      // the draft leaves the sheet before the next step
      if (id === "draft") draft.fade(ramp(s, 0.2, 1.2));
      if (id === "approve" && s < 0.01) draft.position.set(0, 0.262, 0.1);
      if (id === "fix") {
        const looked = s < 4.6;
        lookAt(3, 0.8, d - 0.4, looked ? "green" : s < 6.6 ? "red" : "grey");
        say(looked ? "no answer: \"clean\"?" : s < 6.6 ? "wrong: not checked" : "now UNKNOWN", looked ? "green" : s < 6.6 ? "red" : "grey", looked ? "check" : s < 6.6 ? "cross" : "question", 1.8);
        osv.body.shift("blue", "orange", during(s, 1.6, 6), 0);
      }
      if (id === "result") {
        boards.forEach((b, i) => {
          const k = pop(s, 1 + i * 1.6, 0.5) * end;
          b.fade(k);
          b.scale.setScalar(Math.max(0.01, k));
          b.visible = k > 0.01;
        });
        none.fade(during(s, 5.4, d - 0.3));
        const dim2 = during(s, 0.3, d, 0.6);
        for (const x of [backPlate, pcb, faceBody, ...chips.map((c) => c.body)]) x.fade(1 - 0.85 * dim2);
        screen.fade(1 - 0.85 * dim2);
        for (const c of chips) c.badge.visible = false;
      }
      if (id === "limit") limits.forEach((l, i) => l.fade(during(s, 1.6 + i * 1.3, d - 2.8)));
      pcb.tone("blue", 0.03 * (1 + breathe));
    },
    build(k) {
      const grow = ramp(k, 0.25, 1);
      gridLines.geometry.setDrawRange(0, 2 * Math.floor((ramp(k, 0, 0.55) * gridCount) / 2));
      dial.geometry.setDrawRange(0, 2 * Math.floor((ramp(k, 0.15, 0.8) * dialCount) / 2));
      showArc(elapsedNow / 24, mix(elapsedNow / 24, 1, ramp(k, 0.15, 0.85)));
      sheet.fade(ramp(k, 0, 0.3));
      border.strength(0.8 * ramp(k, 0, 0.4));
      for (const x of [backPlate, pcb, faceBody, ...chips.map((c) => c.body)]) x.fade(ramp(k, 0.2, 0.8));
      asm.scale.set(1, 1, 1);
      asm.position.y = -(1 - grow) * 0.12;
      back.position.x -= (1 - grow) * 0.12;
      face.position.x += (1 - grow) * 0.12;
      hand.fade(ramp(k, 0.7, 1));
      measures.strength(0.75 * apartNow * ramp(k, 0.7, 1));
      for (const g of [osv, kev]) {
        g.body.fade(srcNow * ramp(k, 0.5, 0.9));
        g.flow.strength(0.4 * srcNow * ramp(k, 0.6, 1));
      }
      if (k < 0.9) for (const l of leaders) l.strength(0);
      for (const n of numbers.slice(1)) n.fade(ramp(k, 0.6, 1));
      screen.fade(ramp(k, 0.6, 1));
      titleBlock.fade(ramp(k, 0.6, 1));
    },
  };
}
const clampStep = (v: number) => Math.max(0, Math.min(8, v));

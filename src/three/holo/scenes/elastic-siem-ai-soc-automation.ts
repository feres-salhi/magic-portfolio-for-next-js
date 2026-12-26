// Mini SOC: a night control room. Events flow from the server in the cloud through a curved wall of screens,
// one turns red, the alarm light sweeps the room and the alert travels to the desk where a person decides.
import { Group, PlaneGeometry, Vector3, CatmullRomCurve3 } from "three";
import { along, ball, box, cyl, drawIcon, during, type HoloScene, type Kit, mix, pill, pop, ramp, rbox, ring, type Tone, type World } from "../kit";

export const world: World = {
  tones: { blue: 0x35cfe0, second: 0xffb52e, orange: 0xff7d14, red: 0xff3048, green: 0x45e08a, grey: 0x7b8791, white: 0xdffaff },
  beam: 0xffb52e,
  back: [0x14110c, 0x020304],
  body: { ambient: 0.035, diffuse: 0.22, rim: 0.65, scan: 0.02, grain: 0.1 },
  card: { fill: "rgb(12 14 15 / 0.92)", text: "#f1fdff", round: 0.22, line: 3 },
  build: "own",
  cone: null,
  dust: 0.35,
  gather: false,
  sway: [0.012, 0.22],
};

type V = [number, number, number];
const CYAN = "#35cfe0";
const AMBER = "#ffb52e";
const RED = "#ff3048";
const INK = "#eafcff";
const STEPS = ["problem", "cast", "normal", "detect", "triage", "double", "poison", "fix", "result", "limit"];
/** the screens, left to right: angle on the arc */
const ARC = [-0.86, -0.43, 0, 0.43, 0.86];
const FRAMES = 4;

export default function soc(kit: Kit): HoloScene {
  const { solid, light, label, lines, lights, panel, path } = kit;

  // ---- the floor of the room: a dark deck with light strips running to the wall
  const floor = light(box(0.82, 0.006, 0.52), "grey", "plain", 0.07);
  floor.position.y = -0.004;
  const strips = lines(
    [
      ...[-0.36, -0.22, -0.08, 0.08, 0.22, 0.36].map((x): V[] => [[x, 0.001, 0.25], [x * 0.62, 0.001, -0.17]]),
      [[-0.4, 0.001, 0.25], [0.4, 0.001, 0.25]],
    ],
    "second",
    0.5,
  );
  const arcLine = lines([Array.from({ length: 33 }, (_, i): V => [Math.sin((i / 32 - 0.5) * 2.1) * 0.44, 0.002, 0.25 - Math.cos((i / 32 - 0.5) * 2.1) * 0.43])], "blue", 0.8);

  // ---- the curved wall
  const screens = ARC.map((a) => {
    const g = new Group();
    g.position.set(Math.sin(a) * 0.45, 0.285, 0.24 - Math.cos(a) * 0.44);
    g.rotation.y = -a;
    kit.root.add(g);
    const frame = solid(
      [
        { g: rbox(0.183, 0.128, 0.008, 0.004), at: [0, 0, -0.006] },
        { g: box(0.012, 0.19, 0.008), at: [0, -0.155, -0.012] },
        { g: box(0.11, 0.002, 0.002), at: [0, -0.069, -0.002], glow: 1 },
      ],
      "grey",
      { parent: g },
    );
    const view = panel(0.175, 420, 288, g);
    return { g, frame, view };
  });

  const base = (c: CanvasRenderingContext2D, edge: string, title: string) => {
    c.fillStyle = "#06141a";
    c.fillRect(0, 0, 420, 288);
    c.strokeStyle = edge;
    c.lineWidth = 6;
    c.strokeRect(3, 3, 414, 282);
    c.fillStyle = edge;
    c.font = '700 30px "B612 Mono", monospace';
    c.fillText(title, 20, 42);
    c.fillRect(20, 54, 380, 2);
  };
  const rnd = (i: number) => {
    const v = Math.sin(i * 91.7) * 43758.5453;
    return v - Math.floor(v);
  };
  /** content of screen `i` in frame `f`, calm or red */
  const draw = (i: number, f: number, alarm: boolean, alerts: number) => (c: CanvasRenderingContext2D) => {
    const hot = alarm ? RED : CYAN;
    if (i === 0) {
      base(c, hot, "EVENTS");
      for (let k = 0; k < 16; k++) {
        const h = 24 + 150 * rnd(k * 3 + f * 7) * (alarm && k === 11 ? 0 : 1) + (alarm && k === 11 ? 170 : 0);
        c.fillStyle = alarm && k === 11 ? RED : CYAN;
        c.fillRect(24 + k * 23.5, 262 - h, 16, h);
      }
    } else if (i === 1) {
      base(c, hot, "PROCESSES");
      const rows = ["svchost.exe", "elastic-agent", "explorer.exe", "services.exe", "lsass.exe", "RuntimeBroker"];
      c.font = '400 28px "B612 Mono", monospace';
      for (let k = 0; k < 6; k++) {
        const name = alarm && k === 0 ? "whoami.exe" : rows[(k + f) % 6];
        c.fillStyle = alarm && k === 0 ? RED : "rgb(190 240 248 / 0.85)";
        c.fillText(name, 22, 94 + k * 36);
      }
    } else if (i === 2) {
      base(c, alarm ? RED : AMBER, "MY RULE");
      c.fillStyle = INK;
      c.font = '700 33px "B612 Mono", monospace';
      c.fillText("process.name :", 22, 108);
      c.fillText('"whoami.exe"', 22, 154);
      c.fillStyle = AMBER;
      c.font = '400 26px "B612 Mono", monospace';
      c.fillText("MITRE ATT&CK T1033", 22, 204);
      c.fillStyle = alarm ? RED : CYAN;
      c.font = '800 40px "Archivo", sans-serif';
      c.fillText(alarm ? "MATCH" : "watching" + ".".repeat(f), 22, 262);
      if (alarm) drawIcon(c, "cross", 362, 248, 24, RED);
    } else if (i === 3) {
      base(c, hot, "SERVER");
      c.strokeStyle = alarm ? RED : AMBER;
      c.lineWidth = 4;
      c.beginPath();
      for (let x = 0; x <= 376; x += 8) {
        const y = 170 + Math.sin(x * 0.045 + (f * Math.PI) / 2) * 26 + (rnd(x + f) - 0.5) * 26 - (alarm && x > 240 && x < 280 ? 90 : 0);
        x ? c.lineTo(22 + x, y) : c.moveTo(22 + x, y);
      }
      c.stroke();
      c.fillStyle = INK;
      c.font = '400 26px "B612 Mono", monospace';
      c.fillText("Windows Server 2025", 22, 250);
    } else {
      base(c, hot, "ALERTS");
      c.font = '800 118px "Archivo", sans-serif';
      c.fillStyle = alarm ? RED : INK;
      c.textAlign = "center";
      c.fillText(String(alerts), 210, 190);
      c.font = '400 28px "B612 Mono", monospace';
      c.fillText(alarm ? "medium" : "all quiet", 210, 250);
      for (let k = 0; k < 4; k++) c.fillRect(150 + k * 34, 264, 14, k === f ? 10 : 4);
    }
  };

  // ---- the server inside a cloud, front left
  const server = kit.server(0.12, "blue");
  server.position.set(-0.315, 0, 0.11);
  server.rotation.y = 0.35;
  const cloudLine: V[] = [];
  const puffs: [number, number, number, number, number][] = [[-0.052, 0.085, 0.036, 2.0, 4.3], [-0.022, 0.142, 0.042, 2.9, 0.6], [0.032, 0.132, 0.036, 2.3, -0.2], [0.058, 0.082, 0.034, 1.3, -1.2]];
  for (const [x, y, r, from, to] of puffs) for (let i = 0; i <= 14; i++) cloudLine.push([x + Math.cos(from + ((to - from) * i) / 14) * r, y + Math.sin(from + ((to - from) * i) / 14) * r, 0]);
  cloudLine.push([0.058, 0.048, 0], [-0.052, 0.048, 0], cloudLine[0]);
  const cloud = lines([cloudLine], "white", 0.75);
  cloud.position.set(-0.315, 0, 0.155);
  const awsTag = label("AWS, Frankfurt", { tone: "blue", size: 0.019 });
  awsTag.position.set(-0.27, 0.02, 0.21);

  // ---- the river of events: server, rule gate, up into the wall
  const curve = new CatmullRomCurve3([[-0.29, 0.1, 0.11], [-0.18, 0.055, 0.14], [-0.07, 0.075, 0.07], [0.0, 0.1, 0.0], [0.04, 0.15, -0.09], [0.0, 0.22, -0.17]].map((p) => new Vector3(...p)));
  const bed = path([[-0.29, 0.1, 0.11], [-0.18, 0.055, 0.14], [-0.07, 0.075, 0.07], [0.0, 0.1, 0.0], [0.04, 0.15, -0.09], [0.0, 0.22, -0.17]], "blue", 0.35, 0.002);
  const EVENTS = Math.round(70 * Math.max(0.5, kit.detail));
  const river = lights(EVENTS, 0.013);
  const gate = new Group();
  gate.position.set(0, 0.1, 0);
  gate.rotation.y = 0.75;
  kit.root.add(gate);
  const arch = solid([{ g: ring(0.05, 0.005), glow: 0.8 }, { g: box(0.006, 0.05, 0.006), at: [0, -0.075, 0] }, { g: cyl(0.022, 0.006), at: [0, -0.099, 0] }], "second", { parent: gate });
  const veil = light(new PlaneGeometry(0.07, 0.07), "second", "plain", 0.08, gate);
  const ruleTag = label("my rule", { tone: "second", size: 0.019 });
  ruleTag.position.set(-0.065, 0.085, 0.05);

  // ---- the alarm lamp on the ceiling and its sweeping beam
  const lamp = solid([{ g: cyl(0.022, 0.012), at: [0, 0.012, 0] }, { g: ball(0.016), glow: 1 }, { g: box(0.004, 0.06, 0.004), at: [0, 0.047, 0] }], "grey");
  lamp.position.set(0, 0.43, -0.07);
  const sweeper = new Group();
  sweeper.position.copy(lamp.position);
  kit.root.add(sweeper);
  const beams = [1, -1].map((side) => {
    const g = new Group();
    g.rotation.z = side * 0.95;
    sweeper.add(g);
    const b = light(cyl(0.085, 0.34, 0.006, 24), "red", "beam", 0, g);
    b.position.y = -0.17;
    return b;
  });

  // ---- the desk, the lamp-like helper without hands, the analyst
  const desk = solid([{ g: rbox(0.23, 0.01, 0.09, 0.003), at: [0, 0.074, 0] }, { g: box(0.008, 0.07, 0.07), at: [-0.105, 0.035, 0] }, { g: box(0.008, 0.07, 0.07), at: [0.105, 0.035, 0] }, { g: box(0.23, 0.002, 0.002), at: [0, 0.074, 0.046], glow: 1 }], "grey");
  desk.position.set(0.225, 0, 0.12);
  // the helper: a desk lamp that can only shine on paper and write
  const helper = new Group();
  helper.position.set(0.15, 0.079, 0.115);
  kit.root.add(helper);
  const arm = solid(
    [
      { g: cyl(0.02, 0.008), at: [0, 0.004, 0] },
      { g: cyl(0.0035, 0.07), at: [-0.012, 0.038, 0], rot: [0, 0, 0.35] },
      { g: cyl(0.0035, 0.06), at: [-0.005, 0.094, 0], rot: [0, 0, -0.72] },
      { g: ball(0.0065), at: [-0.024, 0.071, 0] },
    ],
    "second",
    { parent: helper },
  );
  const head = solid([{ g: cyl(0.03, 0.036, 0.009), rot: [0, 0, 0] }, { g: ball(0.012), at: [0, -0.014, 0], glow: 1.7 }], "second", { parent: helper });
  head.position.set(0.02, 0.113, 0);
  head.rotation.z = 0.35;
  const shine = light(cyl(0.042, 0.105, 0.012, 24), "second", "beam", 0.6, helper);
  shine.position.set(0.035, 0.055, 0);
  shine.rotation.z = 0.28;
  const paper = panel(0.064, 160, 130, helper);
  paper.rotation.x = -Math.PI / 2 + 0.55;
  paper.position.set(0.048, 0.022, 0.028);
  const page = (rows: number, verdict: "" | "benign" | "nothing") => (c: CanvasRenderingContext2D) => {
    c.fillStyle = "#fff3d8";
    c.fillRect(0, 0, 160, 130);
    c.fillStyle = "#3a2c10";
    for (let i = 0; i < rows; i++) c.fillRect(14, 16 + i * 18, [128, 112, 132, 96, 120, 70][i], 6);
    if (verdict === "benign") {
      c.fillStyle = "#c96a00";
      c.font = '800 40px "Archivo", sans-serif';
      c.fillText("benign?", 14, 118);
    }
  };
  const helperTag = label("AI: writes only", { tone: "second", size: 0.019 });
  helperTag.position.set(0.15, 0.245, 0.11);

  // the analyst, seated, headset on, seen at an angle
  const analyst = new Group();
  analyst.position.set(0.33, 0, 0.085);
  analyst.rotation.y = -0.6;
  kit.root.add(analyst);
  const torso = solid([{ g: rbox(0.066, 0.088, 0.04, 0.02), at: [0, 0.103, -0.012] }, { g: rbox(0.075, 0.014, 0.06, 0.006), at: [0, 0.055, -0.006] }, { g: cyl(0.005, 0.05), at: [0, 0.025, -0.01] }, { g: rbox(0.07, 0.1, 0.008, 0.004), at: [0, 0.11, -0.042] }], "blue", { parent: analyst, edges: true });
  const face = new Group();
  face.position.set(0, 0.176, -0.008);
  analyst.add(face);
  const skull = solid([{ g: ball(0.026, 22) }, { g: ring(0.029, 0.0032, Math.PI), at: [0, 0.002, 0] }, { g: ball(0.0085, 10), at: [-0.029, 0, 0], glow: 0.9 }, { g: ball(0.0085, 10), at: [0.029, 0, 0], glow: 0.9 }, { g: pill(0.0022, 0.026), at: [-0.022, -0.016, 0.018], rot: [1.1, 0, 0.6], glow: 0.9 }], "blue", { parent: face });
  const monitor = solid([{ g: rbox(0.07, 0.048, 0.005, 0.002), at: [0, 0.11, 0] }, { g: box(0.008, 0.032, 0.005), at: [0, 0.084, 0] }, { g: box(0.056, 0.002, 0.002), at: [0, 0.133, 0.003], glow: 1 }], "blue", { edges: true });
  monitor.position.set(0.262, 0.0, 0.11);
  monitor.rotation.y = -0.55;
  const analystTag = label("analyst", { tone: "blue", icon: "person", size: 0.019 });
  analystTag.position.set(0.345, 0.232, 0.09);

  // ---- travelling things
  const envelope = solid(
    [
      { g: rbox(0.06, 0.04, 0.005, 0.002) },
      { g: box(0.038, 0.0028, 0.001), at: [-0.013, 0.006, 0.0032], rot: [0, 0, -0.55], glow: 1.5 },
      { g: box(0.038, 0.0028, 0.001), at: [0.013, 0.006, 0.0032], rot: [0, 0, 0.55], glow: 1.5 },
    ],
    "second",
    { edges: true },
  );
  const alert = label("", { size: 0.022 });
  const alert2 = label("", { size: 0.022 });
  const bigDot = solid([{ g: ball(0.014), glow: 1.5 }], "red");
  const command = label("", { size: 0.026, mono: true });
  const verdict = label("", { size: 0.027 });
  const note = label("", { size: 0.022 });
  const test = panel(0.11, 250, 150);
  test.show("test-note", (c) => {
    c.fillStyle = "#ffe27a";
    c.fillRect(0, 0, 250, 150);
    c.fillStyle = "#35280a";
    c.font = '700 28px "B612 Mono", monospace';
    c.fillText("fake alert", 20, 42);
    c.font = '800 76px "Archivo", sans-serif';
    c.fillText("TEST", 20, 122);
  });
  const toolsOff = label("no tools", { tone: "red", icon: "lock", size: 0.024 });
  const roles = ([
    ["Windows Server 2025", -0.225, 0.215, 0.11, "blue"],
    ["Elastic Security", -0.02, 0.39, -0.14, "second"],
    ["Tines", 0.085, 0.052, 0.16, "blue"],
  ] as const).map(([t, x, y, z, tone]) => {
    const l = label(t, { tone: tone as Tone, size: 0.02 });
    l.position.set(x, y, z);
    return l;
  });
  const boards = ([
    ["cmd", "whoami", "typed on the server", "blue"],
    ["mail", "email", "AI summary, no manual step", "second"],
  ] as const).map(([key, big, small, tone]) =>
    kit.poster(`soc-${key}`, 0.2, 520, 250, (c) => {
      c.fillStyle = "rgb(8 14 16 / 0.96)";
      c.beginPath();
      c.roundRect(4, 4, 512, 242, 24);
      c.fill();
      c.strokeStyle = kit.css(tone);
      c.lineWidth = 6;
      c.stroke();
      c.fillStyle = INK;
      c.textAlign = "center";
      c.font = '800 92px "Archivo", sans-serif';
      c.fillText(big, 260, 120);
      c.font = '600 34px "Archivo", sans-serif';
      c.fillText(small, 260, 196);
    }),
  );
  const facts = label("host, user, time, T1033", { tone: "green", icon: "check", size: 0.022 });
  const limits = (["one server", "one rule", "trial licence"] as const).map((t, i) => {
    const l = label(t, { tone: "grey", icon: "question", size: 0.022 });
    l.position.set([-0.24, 0.0, 0.245][i], 0.405, 0.05);
    return l;
  });

  const statics = [server, desk, arm, head, torso, skull, monitor, arch, lamp];

  /** how much of the room is switched on; build() lowers it */
  const power = (k: number) => {
    screens.forEach(({ view, frame }, i) => {
      const on = ramp(k, 0.3 + i * 0.11, 0.42 + i * 0.11);
      view.fade(on);
      view.scale.set(1, Math.max(0.02, on), 1);
      frame.fade(ramp(k, 0.05, 0.3));
    });
  };

  // what update() last chose, for build() to dim while the room folds away
  let alarmNow = 0;

  return {
    angle: [-0.14, 0.17],
    update({ step, index, s, d, calm }) {
      const id = step.id;
      const past = (n: string) => index > STEPS.indexOf(n);
      const end = 1 - ramp(s, d - 0.7, d);
      const u = s / d; // whole cycles per step, so that nothing jumps at a step change
      const cycles = (rate: number) => Math.max(1, Math.round(d * rate));

      // ---- alarm: from the match until the alert has reached the desk
      const alarm = id === "detect" ? ramp(s, 6.2, 6.7) : id === "triage" ? 1 - ramp(s, d - 4, d - 3.2) : id === "double" ? during(s, 0.4, d - 0.5) : 0;
      const red = alarm > 0.5;
      alarmNow = alarm;

      for (const x of statics) x.fade(1);
      power(1);
      floor.strength(0.07);
      arcLine.strength(0.8);
      strips.strength(0.5);
      cloud.strength(0.75);
      bed.strength(0.35).flow(u * cycles(0.8));
      strips.tone(red ? "red" : "second");
      const frame = Math.floor(u * cycles(0.55) * FRAMES) % FRAMES;
      screens.forEach(({ view, frame: f }, i) => {
        const alerts = red ? (id === "double" && s > 3 ? 2 : 1) : 0;
        view.show(`${i}-${frame}-${red}-${i === 4 ? alerts : 0}`, draw(i, frame, red, alerts));
        f.tone("grey");
      });

      // ---- the river
      const held = id === "detect" ? during(s, 4.6, d - 0.2, 0.5) : 0;
      for (let i = 0; i < EVENTS; i++) {
        const p = (i / EVENTS + u * cycles(0.14)) % 1;
        const at = curve.getPointAt(p);
        const j = Math.sin(i * 12.7);
        const k = Math.sin(i * 7.3);
        const passed = p > 0.55;
        river.put(i, at.x + j * 0.008, at.y + k * 0.008, at.z + Math.sin(i * 3.1) * 0.008, Math.min(1, p * 8, (1 - p) * 8) * (1 - 0.7 * held), passed ? "second" : "blue", 0.75 + 0.5 * Math.abs(j));
      }
      river.done();
      gate.scale.setScalar(1);
      arch.tone("second", 0).fade(1);
      veil.tone("second").strength(0.08);
      if (red && id !== "double") {
        arch.tone("red", 0.3);
        veil.tone("red").strength(0.3);
      }

      // ---- the beacon
      lamp.tone(red ? "red" : "grey", red ? 0.6 : 0);
      sweeper.rotation.y = calm ? 0.6 : u * cycles(0.45) * Math.PI * 2;
      for (const b of beams) b.strength(0.55 * alarm);

      // ---- the people and the helper at rest
      const writing = id === "triage" ? during(s, 4, 8.5) : id === "poison" ? during(s, 3.2, 7) : 0;
      head.tone("second", writing * 0.3);
      shine.strength(0.28 + 0.4 * writing);
      helper.rotation.y = 0;
      face.rotation.set(0.12 + 0.015 * Math.sin(u * cycles(0.3) * Math.PI * 2), 0, 0);
      torso.tone("blue");
      skull.tone("blue");
      monitor.tone("blue");
      const rows = id === "triage" ? Math.floor(Math.min(6, Math.max(0, (s - 4) / 0.7))) : id === "double" ? 6 * (1 - ramp(s, 1, 1.2)) : id === "poison" ? Math.floor(Math.min(6, Math.max(0, (s - 3.2) / 0.5))) : 0;
      const bad = id === "poison" && s > 6.4;
      paper.show(`page-${rows}-${bad}`, page(rows, bad ? "benign" : ""));
      paper.fade(id === "triage" || id === "poison" ? ramp(s, 1, 1.6) * end : id === "fix" ? 0 : 0);

      // ---- clear what belongs to one step
      for (const l of [envelope, alert, alert2, command, verdict, note, test, toolsOff, facts, ...roles, ...boards, ...limits]) l.visible = false;
      bigDot.visible = false;
      const show = (l: typeof alert, k: number, at: V) => {
        l.fade(k);
        l.position.set(...at);
      };
      // labels of the fixed cast
      awsTag.fade(id === "problem" || id === "limit" ? 0 : id === "cast" ? ramp(s, 0.6, 1.2) : 1);
      ruleTag.fade(id === "problem" || id === "result" ? 0 : id === "cast" ? ramp(s, 4, 4.6) : id === "limit" ? 1 - ramp(s, 0, 0.8) : 1);
      helperTag.fade(id === "cast" ? ramp(s, 7.6, 8.2) * end : id === "fix" ? end : 0);
      analystTag.fade(id === "cast" ? ramp(s, 9.4, 10) * end : id === "triage" || id === "fix" ? during(s, 1, d - 0.2) : 0);
      if (id === "limit") awsTag.fade(0);
      // fade tags out at the end of the step before they vanish
      if (id === "fix" || id === "cast") awsTag.fade(id === "cast" ? ramp(s, 0.6, 1.2) : 1);

      if (id === "problem") {
        const k = during(s, 2.5, d - 0.4, 0.5);
        command.set("someone is inside?", "orange", "question").fade(k);
        command.position.set(-0.16, 0.41, 0.08);
      }
      if (id === "cast") {
        roles[0].fade(during(s, 1, d - 0.2));
        roles[1].fade(during(s, 3.4, d - 0.2));
        roles[2].fade(during(s, 5.8, d - 0.2));
      }
      if (id === "normal") {
        const k = during(s, 3.5, d - 0.3);
        verdict.set("no alert", "green", "check");
        show(verdict, k, [0.0, 0.405, -0.02]);
      }
      if (id === "detect") {
        // one red event leaves the server, is stopped at the rule and turns the room red
        const p = 0.56 * ramp(s, 1.2, 5.6);
        const at = curve.getPointAt(p);
        bigDot.visible = s > 0.8;
        bigDot.position.copy(at);
        bigDot.scale.setScalar(Math.max(0.01, pop(s, 0.8) * end));
        command.set("whoami", "red", "alert").fade(during(s, 1, d - 0.3));
        command.position.set(at.x, at.y + 0.055, at.z + 0.03);
        verdict.set("alert: T1033", "red", "cross");
        show(verdict, during(s, 6.4, d - 0.2), [0.0, 0.41, 0.02]);
        gate.scale.setScalar(1 + 0.25 * during(s, 5.6, 7.2));
      }
      if (id === "triage") {
        // the alert card goes to Tines, the helper writes, the email travels to the analyst
        const go = ramp(s, 0.6, 3.4);
        alert.set("alert", "red", "alert").fade(during(s, 0.3, 4.6));
        along(alert, go, [0.0, 0.17, 0.03], [0.07, 0.2, 0.1], [0.13, 0.215, 0.12]);
        roles[2].fade(during(s, 0.8, 4.4));
        const mail = ramp(s, 8, 10.2);
        envelope.visible = s > 8 && s < d - 0.6;
        along(envelope, mail, [0.185, 0.13, 0.14], [0.22, 0.24, 0.15], [0.262, 0.14, 0.135]);
        envelope.rotation.set(0, -0.4 * mail, 0.2 * Math.sin(mail * Math.PI));
        envelope.scale.setScalar(Math.max(0.01, 1 - 0.55 * ramp(s, 10.2, 11)));
        envelope.tone("second", 0.3);
        note.set("email sent", "green", "check");
        show(note, during(s, 10.2, d - 0.3), [0.19, 0.39, 0.1]);
        monitor.tone(s > 10.2 ? "green" : "blue", s > 10.2 ? 0.2 * end : 0);
        face.rotation.y = -0.35 * during(s, 10, d - 0.3);
      }
      if (id === "double") {
        const a = pop(s, 1.2);
        const b = pop(s, 3);
        alert.set("alert 1: start", "red", "alert");
        alert2.set("alert 2: end", "red", "alert");
        show(alert, during(s, 1.2, d - 0.3), [0.12, 0.215, 0.13]);
        show(alert2, during(s, 3, d - 0.3), [0.14, 0.27, 0.13]);
        alert.scale.setScalar(Math.max(0.01, a));
        alert2.scale.setScalar(Math.max(0.01, b));
        command.set("one command", "white").fade(during(s, 0.5, d - 0.3));
        command.position.set(-0.18, 0.21, 0.13);
        note.set("alert fatigue", "orange", "alert");
        show(note, during(s, 5.6, d - 0.3), [0.12, 0.35, 0.12]);
        face.rotation.x = 0.12 + 0.28 * during(s, 5, d - 0.4, 0.8);
      }
      if (id !== "double") {
        alert.scale.setScalar(1);
        alert2.scale.setScalar(1);
      }
      if (id === "poison") {
        const go = ramp(s, 0.8, 2.8);
        test.fade(during(s, 0.6, d - 0.4));
        along(test, go, [-0.05, 0.3, 0.15], [0.06, 0.3, 0.17], [0.11, 0.24, 0.17]);
        verdict.set("fooled: benign", "red", "cross");
        show(verdict, during(s, 6.6, d - 0.3), [0.19, 0.4, 0.1]);
        head.tone(s > 6.4 ? "orange" : "second", 0.3);
      }
      if (id === "fix") {
        toolsOff.fade(during(s, 1.2, d - 0.3));
        toolsOff.position.set(0.14, 0.315, 0.11);
        note.set("untrusted input", "orange", "eye");
        show(note, during(s, 3, d - 0.3), [-0.03, 0.2, 0.1]);
        verdict.set("analyst decides", "green", "check");
        show(verdict, during(s, 5, d - 0.3), [0.24, 0.405, 0.09]);
        monitor.tone("green", 0.2 * during(s, 5, d - 0.3));
        face.rotation.x = 0.12 + 0.18 * during(s, 5.2, 6.6);
      }
      if (id === "result") {
        const k = pop(s, 1);
        boards[0].position.set(-0.215, 0.29, 0.12);
        boards[1].position.set(0.165, 0.29, 0.12);
        screens.forEach(({ view }) => view.fade(1 - 0.75 * during(s, 0.5, d - 0.2, 0.6)));
        boards.forEach((b, i) => {
          const g = (i ? pop(s, 3.2) : k) * end;
          b.fade(g);
          b.visible = g > 0.01;
          b.scale.setScalar(Math.max(0.01, g));
        });
        envelope.visible = s > 1.4 && s < d - 0.4;
        along(envelope, ramp(s, 1.4, 3.6), [-0.075, 0.29, 0.13], [-0.025, 0.33, 0.14], [0.02, 0.29, 0.13]);
        envelope.rotation.set(0, 0, 0);
        envelope.scale.setScalar(Math.max(0.01, 0.8 * (1 - ramp(s, d - 0.9, d - 0.4))));
        facts.fade(during(s, 5, d - 0.3));
        facts.position.set(0.1, 0.185, 0.13);
      }
      if (id === "limit") limits.forEach((l, i) => l.fade(during(s, 0.8 + i * 1.2, d - 0.6)));
      // the helper's lamp nods while it writes
      head.rotation.z = 0.35 + (calm ? 0 : 0.06 * writing * Math.sin(s * 9));
      if (past("poison") && id === "fix") head.tone("second", 0);
    },
    build(k) {
      // the floor strips draw, the room's things rise, then the wall switches on screen by screen
      power(k);
      strips.strength(0.5 * ramp(k, 0, 0.2));
      arcLine.strength(0.8 * ramp(k, 0, 0.25));
      cloud.strength(0.75 * ramp(k, 0.5, 0.9));
      bed.strength(0.35 * ramp(k, 0.6, 1));
      floor.strength(0.07 * ramp(k, 0, 0.2));
      for (const x of statics) x.fade(ramp(k, 0.15, 0.55));
      for (const l of [awsTag, ruleTag]) l.fade(k < 1 ? 0 : 1);
      shine.strength(0.28 * ramp(k, 0.8, 1));
      for (const b of beams) b.strength(0.55 * alarmNow * ramp(k, 0.6, 1));
      veil.strength((alarmNow > 0.5 ? 0.3 : 0.08) * ramp(k, 0.5, 0.9));
      if (k < 0.5) bigDot.visible = false;
    },
  };
}

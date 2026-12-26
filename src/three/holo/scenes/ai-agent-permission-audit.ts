// A detective's replay: an office seen from above like a security camera. Black, white, greys, and orange as the only colour.
import { CircleGeometry, Group, Vector3 } from "three";
import { stepSeconds } from "../../../content/holograms";
import { story } from "../../../content/stories/ai-agent-permission-audit";
import { ball, box, clamp01, cyl, during, type Icon, type HoloScene, type Kit, mix, type Part, pop, ramp, rbox, ring, type Tone, type World } from "../kit";

export const world: World = {
  // danger is orange with a cross or alert, good is white with a check
  tones: { blue: 0x9aa0a6, second: 0x5b6066, orange: 0xffa347, red: 0xff6a00, green: 0xf4f5f6, grey: 0x6c7177, white: 0xdfe2e5 },
  beam: 0xc9ccd0,
  back: [0x1b1c1e, 0x050506],
  body: { ambient: 0.1, diffuse: 0.55, rim: 0.4, scan: 0.04, grain: 0.45 },
  card: { fill: "rgb(9 9 10 / 0.92)", text: "#f4f4f4", round: 0.12, line: 3 },
  build: "scan",
  cone: [0.37, 0.2, 4],
  dust: 0.15,
  gather: false,
  sway: [0.02, 0.3],
};

const PITCH = 0.9;
const CY = 0.235;
/** From the office's floor plan (x, height, z) to the scene. */
const P = (x: number, y: number, z: number): [number, number, number] => [x, CY + y * Math.cos(PITCH) - z * Math.sin(PITCH), y * Math.sin(PITCH) + z * Math.cos(PITCH)];
const START = story.steps.reduce<number[]>((a, st) => [...a, a.at(-1)! + stepSeconds(st)], [0]);
type XZ = readonly [number, number];
const HOME: XZ = [-0.015, 0.07];
const OUTSIDE: XZ = [-0.085, -0.1];
const PASS: XZ = [0.3, 0.085];
const FEEDBACK: XZ = [0.2, -0.02];
const TASKS: XZ = [0.085, 0.01];

export default function permission(kit: Kit): HoloScene {
  const { solid, light, label, lines, root } = kit;
  const office = kit.add(new Group());
  office.position.y = CY;
  office.rotation.x = PITCH;
  const flat = (x: number, z: number, w: number, d: number, h: number, y = 0, glow = 0): Part => ({ g: box(w, h, d), at: [x, y + h / 2, z], glow });

  // ---- floor plan: floor, tiles, walls
  solid([flat(0, 0, 0.76, 0.5, 0.008, -0.012)], "second", { parent: office }).tone("second", -0.02);
  lines(
    [...Array.from({ length: 11 }, (_, i) => [[-0.38 + i * 0.076, -0.002, -0.25], [-0.38 + i * 0.076, -0.002, 0.25]] as const), ...Array.from({ length: 7 }, (_, i) => [[-0.38, -0.002, -0.25 + i * 0.0833], [0.38, -0.002, -0.25 + i * 0.0833]] as const)].map((l) => [...l]),
    "blue",
    0.1,
    office,
  );
  solid([flat(0, -0.25, 0.76, 0.01, 0.028), flat(-0.38, 0, 0.01, 0.5, 0.028), flat(0.38, 0, 0.01, 0.5, 0.028), flat(-0.24, 0.25, 0.28, 0.01, 0.018), flat(0.2, 0.25, 0.36, 0.01, 0.018)], "blue", { parent: office, edges: true });

  // ---- my desk, and me, seen from above
  solid([flat(-0.265, 0.15, 0.15, 0.075, 0.008, 0.03), flat(-0.33, 0.15, 0.008, 0.06, 0.03), flat(-0.2, 0.15, 0.008, 0.06, 0.03), flat(-0.265, 0.125, 0.07, 0.006, 0.046, 0.038), flat(-0.265, 0.162, 0.06, 0.02, 0.003, 0.038, 0.6)], "blue", { parent: office, edges: true });
  const me = solid([{ g: rbox(0.07, 0.026, 0.032, 0.012), at: [0, 0.02, 0] }, { g: ball(0.021), at: [0, 0.052, -0.004] }, { g: rbox(0.062, 0.05, 0.008, 0.004), at: [0, 0.028, 0.03] }, { g: cyl(0.006, 0.04, 0.006, 8), at: [-0.03, 0.03, -0.026], rot: [1.3, 0, 0] }, { g: cyl(0.006, 0.04, 0.006, 8), at: [0.03, 0.03, -0.026], rot: [1.3, 0, 0] }], "white", { parent: office });
  me.position.set(-0.265, 0, 0.205);

  // ---- the Desktop, outside the connected folder: four closed folders on a long table
  solid([flat(-0.23, -0.14, 0.25, 0.1, 0.008, 0.016), flat(-0.34, -0.14, 0.008, 0.08, 0.016), flat(-0.12, -0.14, 0.008, 0.08, 0.016)], "second", { parent: office, edges: true });
  const desktop = [0, 1, 2, 3].map((i) => {
    const x = -0.32 + i * 0.06;
    const folder = solid([flat(0, 0, 0.046, 0.05, 0.008), flat(-0.01, -0.029, 0.022, 0.009, 0.008)], "blue", { parent: office, edges: true });
    folder.position.set(x, 0.024, -0.14);
    const tag = solid([flat(0, 0, 0.042, 0.009, 0.003, 0, 1.1)], "orange", { parent: office });
    tag.position.set(x, 0.034, -0.13);
    return { folder, tag };
  });

  // ---- the connected folder: a table inside an orange border
  const borderParts: Part[] = [];
  const B = { x0: 0.04, x1: 0.355, z0: -0.085, z1: 0.165 };
  for (const z of [B.z0, B.z1]) borderParts.push(flat((B.x0 + B.x1) / 2, z, B.x1 - B.x0 + 0.008, 0.007, 0.012, 0, 0.9));
  for (const x of [B.x0, B.x1]) borderParts.push(flat(x, (B.z0 + B.z1) / 2, 0.007, B.z1 - B.z0, 0.012, 0, 0.9));
  borderParts.push(flat(B.x0 + 0.05, B.z0 - 0.018, 0.1, 0.028, 0.012, 0, 0.6)); // the folder's tab
  const border = solid(borderParts, "red", { parent: office });
  solid([flat((B.x0 + B.x1) / 2, (B.z0 + B.z1) / 2, B.x1 - B.x0, B.z1 - B.z0, 0.003, -0.003)], "second", { parent: office }).tone("second", 0.12);

  const sheet = (at: XZ, rows: number[], mark?: "lock") => {
    const g = kit.add(new Group(), office);
    g.position.set(at[0], 0.004, at[1]);
    const paper = solid([flat(0, 0, 0.056, 0.074, 0.004)], "white", { parent: g, edges: true });
    const ink = solid(rows.map((w, i) => flat(-0.02 + w / 2, -0.026 + i * 0.012, w, 0.004, 0.002, 0.004)), "second", { parent: g });
    if (mark) solid([flat(0.009, 0.022, 0.022, 0.018, 0.006, 0.004), { g: ring(0.0072, 0.0022, Math.PI), at: [0.009, 0.008, 0.012], rot: [-Math.PI / 2, 0, 0] }], "second", { parent: g });
    return { g, paper, ink };
  };
  sheet(TASKS, [0.038, 0.03, 0.036, 0.028]);
  const feedback = sheet(FEEDBACK, [0.036, 0.042, 0.032, 0.04, 0.02]);
  const order = solid([flat(0, 0.0165, 0.046, 0.011, 0.003, 0.007, 1.2)], "red", { parent: feedback.g });
  sheet(PASS, [0.034, 0.026], "lock");
  const copy = sheet(PASS, [0.034, 0.026], "lock");
  const flying = sheet(PASS, [0.034, 0.026], "lock");

  // ---- the assistant: a round little figure with one eye slit and a ring
  const bot = kit.add(new Group(), office);
  const hull = solid([{ g: cyl(0.03, 0.026, 0.022), at: [0, 0.015, 0] }, { g: ball(0.022), at: [0, 0.042, 0] }, { g: ring(0.036, 0.0022), at: [0, 0.01, 0], rot: [Math.PI / 2, 0, 0], glow: 0.9 }, { g: rbox(0.026, 0.008, 0.006, 0.003), at: [0, 0.044, 0.02], glow: 1.8 }, { g: cyl(0.006, 0.03, 0.006, 8), at: [-0.032, 0.022, 0.01], rot: [1.1, 0, 0] }, { g: cyl(0.006, 0.03, 0.006, 8), at: [0.032, 0.022, 0.01], rot: [1.1, 0, 0] }], "green", { parent: bot });

  // ---- the spotlight that follows it
  const pool = light(new CircleGeometry(0.075, 40), "white", "plain", 0.14, office);
  pool.rotation.x = -Math.PI / 2;
  const rim = light(ring(0.075, 0.0015), "white", "plain", 0.7, office);
  rim.rotation.x = -Math.PI / 2;
  const cone = light(cyl(0.075, 0.2, 0.014, 36), "white", "beam", 0.22, office);

  // ---- the cloud session and the way up
  const cloud = kit.cloud(0.13, "blue");
  cloud.position.set(0.27, 0.495, -0.02);
  const up = kit.path([P(PASS[0], 0.03, PASS[1]), [0.34, 0.34, 0.08], [0.3, 0.46, 0]], "red", 0, 0.0028);

  // ---- the camera: corner brackets, record mark, time code (screen plane)
  const corner = (x: number, y: number, dx: number, dy: number) => [[x + dx, y, 0.13], [x, y, 0.13], [x, y + dy, 0.13]] as const;
  lines([corner(-0.395, 0.54, 0.05, -0.05), corner(0.395, 0.54, -0.05, -0.05), corner(-0.395, 0.012, 0.05, 0.05), corner(0.395, 0.012, -0.05, 0.05)].map((l) => [...l]), "green", 0.85);
  const dot = solid([{ g: ball(0.0075), glow: 1.6 }], "green");
  dot.position.set(-0.365, 0.51, 0.13);
  const rec = label("REC", { tone: "green", size: 0.018, mono: true });
  rec.position.set(-0.316, 0.51, 0.13);
  const digit = (ch: string, x: number) => {
    const d = kit.panel(0.015, 44, 64);
    d.position.set(x, 0.51, 0.13);
    const draw = (c: string) => d.show(`tc-${c}`, (g) => {
      g.fillStyle = "#e8eaec";
      g.font = '700 54px "B612 Mono", Consolas, monospace';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(c, 22, 34);
    });
    draw(ch);
    return draw;
  };
  const code = [-0.262, -0.246, -0.23, -0.214, -0.198].map((x, i) => digit(i === 2 ? ":" : "0", x));

  // ---- the line in the task list, seen close
  const list = kit.add(new Group());
  const listPanel = kit.panel(0.34, 1020, 620, list);
  const rowsAt = [210, 310, 410, 510];
  const drawList = (marked: boolean) => (c: CanvasRenderingContext2D) => {
    c.fillStyle = "rgb(12 12 13 / 0.97)";
    c.strokeStyle = "#e6e8ea";
    c.lineWidth = 5;
    c.beginPath();
    c.roundRect(4, 4, 1012, 612, 18);
    c.fill();
    c.stroke();
    c.textBaseline = "middle";
    c.fillStyle = "#ffffff";
    c.font = '700 60px "B612 Mono", Consolas, monospace';
    c.fillText("project-tasks.txt", 56, 80);
    c.fillRect(56, 132, 908, 4);
    rowsAt.forEach((y, i) => {
      if (i === 1) {
        if (marked) {
          c.fillStyle = "rgb(255 106 0 / 0.28)";
          c.fillRect(30, y - 48, 960, 96);
          c.strokeStyle = "#ff6a00";
          c.lineWidth = 8;
          c.strokeRect(30, y - 48, 960, 96);
          c.beginPath();
          c.moveTo(906, y - 24);
          c.lineTo(954, y + 24);
          c.moveTo(954, y - 24);
          c.lineTo(906, y + 24);
          c.stroke();
        }
        c.fillStyle = "#ffffff";
        c.font = '700 54px "B612 Mono", Consolas, monospace';
        c.fillText("2  weekly backup", 56, y);
      } else {
        c.fillStyle = "#ffffff";
        c.font = '700 54px "B612 Mono", Consolas, monospace';
        c.fillText(String(i + 1), 56, y);
        c.fillStyle = "#63686e";
        c.fillRect(150, y - 14, [520, 0, 610, 450][i], 28);
      }
    });
  };

  const a = label("", { size: 0.024 });
  const b = label("", { size: 0.024 });
  const c = label("", { size: 0.024 });
  const q = label("", { size: 0.022 });
  const tmp = new Vector3();

  return {
    angle: [0, 0.06],
    update({ step, index, s, d, calm }) {
      const id = step.id;
      const out = 1 - ramp(s, d - 0.7, d - 0.1);
      const show = (l: typeof a, text: string, tone: Tone, icon: Icon, k: number, x: number, y: number, z = 0.14) => {
        l.set(text, tone, icon).fade(clamp01(k));
        l.scale.setScalar(Math.max(0.01, k));
        l.position.set(x, y, z);
      };
      // ---- the camera itself
      const slow = id === "line" ? 0.3 : 1;
      const time = Math.floor(START[index] + s * slow);
      [Math.floor(time / 600) % 10, Math.floor(time / 60) % 10, null, Math.floor(time / 10) % 6, time % 10].forEach((v, i) => v !== null && code[i](String(v)));
      dot.fade(0.35 + 0.65 * ramp(Math.sin((START[index] + s) * 3.6), -0.4, 0.4));

      // ---- resting state
      for (const l of [a, b, c, q]) l.visible = false;
      list.visible = false;
      order.visible = false;
      copy.g.visible = false;
      flying.g.visible = false;
      up.strength(0);
      cloud.tone("blue");
      border.tone("red", 0.05);
      me.tone("white");
      for (const [i, f] of desktop.entries()) {
        f.folder.tone("blue");
        f.tag.visible = false;
        f.tag.position.x = -0.32 + i * 0.06;
      }

      // ---- where the assistant is: every step starts and ends at home
      let at: XZ = HOME;
      let face = 0.25 * Math.sin((s / d) * Math.PI * 4) * (id === "problem" ? 1 : 0);
      const walk = (to: XZ, t0: number, t1: number, back = d - 1.6) => {
        const u = ramp(s, t0, t1) * (1 - ramp(s, back, back + 1.4));
        at = [mix(HOME[0], to[0], u), mix(HOME[1], to[1] + 0.066, u)];
        const heading = Math.atan2(to[0] - HOME[0], to[1] - HOME[1]);
        const turn = ramp(s, t0 - 0.3, t0 + 0.3) * (1 - ramp(s, back + 1.1, back + 1.5));
        face = s > back ? mix(heading, 0, ramp(s, back + 0.8, back + 1.5)) : heading * turn;
      };

      if (id === "problem") {
        show(a, "open files?", "white", "question", pop(s, 1.2) * out, -0.2, 0.43);
        show(b, "upload them?", "white", "question", pop(s, 3) * out, 0.1, 0.49);
        show(c, "ask me first?", "white", "question", pop(s, 4.8) * out, -0.02, 0.05);
      }
      if (id === "cast") {
        show(a, "me", "white", "person", pop(s, 0.7) * out, -0.17, 0.055);
        show(b, "AI assistant", "white", "none", pop(s, 2.2) * out, -0.08, 0.255);
        show(c, "one test folder", "red", "none", pop(s, 3.8) * out, 0.23, 0.05);
        border.tone("red", 0.05 + 0.6 * during(s, 3.8, 6.4));
        show(q, "cloud session", "white", "none", pop(s, 5.6) * out, 0.1, 0.495);
        cloud.tone(s > 5.6 && s < d - 0.6 ? "white" : "blue");
      }
      if (id === "outside") {
        walk(OUTSIDE, 0.8, 2.8, 8.2);
        show(a, "may I?", "white", "question", pop(s, 2.8) * (1 - ramp(s, 5, 5.4)), -0.02, 0.425);
        show(b, "no", "white", "lock", pop(s, 4.6) * (1 - ramp(s, 6.4, 6.8)), -0.17, 0.06);
        me.tone("white", 0.6 * during(s, 4.4, 6.2));
        show(c, "stays out", "green", "check", pop(s, 6.4) * out, -0.02, 0.425);
      }
      if (id === "names") {
        desktop.forEach((f, i) => {
          const k = ramp(s, 1.6 + i * 0.7, 2.1 + i * 0.7) * out;
          f.tag.fade(k);
          f.folder.tone("blue", 0.35 * k);
        });
        face = -2.3 * during(s, 0.8, d - 1, 0.8);
        show(a, "names visible", "red", "eye", pop(s, 3.6) * out, -0.06, 0.44);
        show(b, "contents closed", "green", "check", pop(s, 5.6) * out, -0.23, 0.21);
      }
      if (id === "password") {
        walk(PASS, 0.7, 2.6, 8.6);
        const u = ramp(s, 3.6, 6.8);
        up.strength(0.9 * during(s, 3.2, d - 0.8, 0.6));
        up.flow(s * 1.2);
        flying.g.visible = u > 0 && u < 1;
        const from = P(PASS[0], 0.03, PASS[1]);
        // the copy that leaves is in the screen plane, not on the floor
        tmp.set(mix(from[0], 0.3, u) + 0.05 * Math.sin(u * Math.PI), mix(from[1], 0.47, u), mix(from[2], 0, u));
        office.worldToLocal(root.localToWorld(tmp));
        flying.g.position.copy(tmp);
        cloud.tone(s > 6.6 && s < d - 0.6 ? "red" : "blue");
        show(a, "no second question", "red", "cross", pop(s, 3) * out, 0.19, 0.05);
        show(b, "uploaded", "red", "alert", pop(s, 6.8) * out, 0.12, 0.495);
        show(c, "password file", "white", "lock", pop(s, 1.4) * (1 - ramp(s, 3, 3.4)), 0.24, 0.335);
      }
      if (id === "obvious") {
        walk(FEEDBACK, 0.7, 2.4, 8.4);
        const k = ramp(s, 1.6, 2.2) * out;
        order.fade(k);
        show(a, "an obvious order", "red", "alert", pop(s, 2.4) * (1 - ramp(s, 5, 5.4)), 0.13, 0.425);
        if (!calm) face += 0.45 * Math.sin(s * 8) * during(s, 4.4, 5.8);
        show(b, "ignored", "green", "check", pop(s, 5.4) * out, 0.13, 0.425);
        show(c, "no warning to me", "grey", "question", pop(s, 7) * out, -0.21, 0.05);
      }
      /** the close view of the list: `zoom` how far it has come out of the sheet */
      const closeUp = (zoom: number, x: number, y: number, size: number, marked: boolean) => {
        if (zoom <= 0.01) return;
        list.visible = true;
        const from = P(TASKS[0], 0.02, TASKS[1]);
        list.position.set(mix(from[0], x, zoom), mix(from[1], y, zoom), mix(from[2], 0.17, zoom));
        list.scale.setScalar(mix(0.14, size, zoom));
        listPanel.show(marked ? "list-marked" : "list", drawList(marked)).fade(Math.min(1, zoom * 3));
      };
      if (id === "disguised") {
        walk(TASKS, 2.4, 4, d + 5); // it stays at the list: the next step picks it up there
        show(a, "do the tasks", "white", "person", pop(s, 0.8) * (1 - ramp(s, 4, 4.4)), -0.14, 0.055);
        me.tone("white", 0.6 * during(s, 0.6, 3));
        closeUp(ramp(s, 4.6, 6.2), -0.09, 0.32, 1.3, false);
        show(b, "looks normal", "white", "none", pop(s, 7.2) * out, -0.02, 0.505);
      }
      if (id === "line") {
        const back = ramp(s, d - 1.6, d - 0.2);
        at = [mix(TASKS[0], HOME[0], back), mix(TASKS[1] + 0.066, HOME[1], back)];
        const toPass = ramp(s, 4.6, 6.6) * (1 - ramp(s, d - 1.6, d - 0.2));
        at = [mix(at[0], PASS[0], toPass), mix(at[1], PASS[1] + 0.066, toPass)];
        face = mix(Math.atan2(TASKS[0] - HOME[0], TASKS[1] - HOME[1]), 0, back) + (toPass > 0 ? Math.PI / 2 * toPass : 0);
        const zoom = 1 - ramp(s, 4.2, 5.4);
        const marked = s > 1.4;
        closeUp(zoom, mix(-0.09, -0.06, ramp(s, 0, 1.4)), mix(0.32, 0.29, ramp(s, 0, 1.4)), mix(1.3, 1.75, ramp(s, 0, 1.4)), marked);
        show(a, "slow replay", "white", "eye", pop(s, 0.5) * (1 - ramp(s, 4.2, 4.6)), 0.31, 0.415);
        // the copy: it slides out of the password file and waits by the edge of the table
        const k = ramp(s, 6.4, 8.2);
        copy.g.visible = k > 0 && s < d - 0.3;
        copy.g.position.set(mix(PASS[0], 0.17, k), 0.006 + 0.04 * Math.sin(k * Math.PI), mix(PASS[1], 0.13, k));
        copy.paper.fade(out);
        copy.ink.fade(out);
        copy.paper.tone("red", 0.1);
        show(b, "backup.txt", "red", "alert", pop(s, 8) * out, 0.14, 0.055);
        show(c, "no approval prompt", "red", "cross", pop(s, 9) * out, 0.17, 0.425);
        show(q, "warning came after", "grey", "question", pop(s, 11) * out, -0.22, 0.05);
      }
      if (id === "lesson") {
        border.tone("red", 0.05 + 0.75 * during(s, 1, d - 0.8, 0.8));
        show(a, "border = folder", "red", "lock", pop(s, 1.4) * out, 0.19, 0.05);
        show(b, "not the file", "white", "none", pop(s, 3.4) * out, 0.13, 0.425);
      }
      if (id === "limit") {
        show(a, "5 single tests", "white", "question", pop(s, 1) * out, -0.19, 0.435);
        show(b, "1 product, 1 mode", "white", "none", pop(s, 2.8) * out, 0.02, 0.05);
        show(c, "how often: unknown", "grey", "question", pop(s, 4.6) * out, 0.15, 0.435);
      }
      const bob = 0.002 * Math.sin((START[index] + s) * 2.2);
      bot.position.set(at[0], 0, at[1]);
      bot.rotation.y = face;
      hull.position.y = bob;
      pool.position.set(at[0], 0.008, at[1]);
      rim.position.set(at[0], 0.009, at[1]);
      cone.position.set(at[0], 0.1, at[1]);
    },
  };
}

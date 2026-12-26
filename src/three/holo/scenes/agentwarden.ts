// AgentWarden: a small fortress. The robot can only ask; a guard, a log and a watchtower stand between it and the files.
import { Group, PlaneGeometry } from "three";
import { along, box, clamp01, cyl, drawIcon, during, FORTRESS, type HoloScene, type Kit, type Label, mix, type Part, parts, pop, ramp, rbox, ring, ball, type Tone } from "../kit";

const BOX = [-0.27, 0, 0.06] as const;
const DESK = [-0.125, 0.232, 0.08] as const; // where a request is checked
const STEPS = ["problem", "cast", "allowed", "denied", "trick", "alarm", "fix", "closed", "result", "limit"];
/** What the writer has noted by the end of a step. */
const LOG: [step: string, text: string, tone: Tone, icon: "check" | "cross"][] = [
  ["allowed", "allowed", "green", "check"],
  ["denied", "denied", "red", "cross"],
  ["trick", "allowed", "orange", "check"],
  ["fix", "denied", "red", "cross"],
];

export const world = FORTRESS;
export default function agentwarden(kit: Kit): HoloScene {
  const { solid, light, label, root } = kit;
  const disc = light(new PlaneGeometry(0.86, 0.6), "blue", "disc", 0.55);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = -0.001;

  // ---- the robot in its glass box
  const cell = kit.add(new Group());
  cell.position.set(...BOX);
  const plate = solid([{ g: rbox(0.17, 0.012, 0.14, 0.004), at: [0, 0.006, 0] }], "blue", { parent: cell, edges: true });
  const glass = light(box(0.16, 0.19, 0.13), "blue", "glass", 0.5, cell);
  glass.position.y = 0.107;
  const SIDES = [-1, 1];
  const frame = solid(
    parts(
      SIDES.flatMap((x) => SIDES.map((z) => ({ g: box(0.004, 0.19, 0.004), at: [x * 0.08, 0.107, z * 0.065], glow: 0.7 }) as Part)),
      SIDES.map((z) => ({ g: box(0.164, 0.004, 0.004), at: [0, 0.202, z * 0.065], glow: 0.7 }) as Part),
      SIDES.map((x) => ({ g: box(0.004, 0.004, 0.134), at: [x * 0.08, 0.202, 0], glow: 0.7 }) as Part),
    ),
    "blue",
    { parent: cell },
  );
  const shutter = solid(Array.from({ length: 9 }, (_, i) => ({ g: rbox(0.172, 0.018, 0.142, 0.003), at: [0, -0.011 - i * 0.021, 0] as const })), "red", { parent: cell, edges: true });
  shutter.position.y = 0.205;
  const robot = kit.robot("blue", cell);
  robot.position.y = 0.012;

  // ---- the gate, the guard with the rule book, the files
  const gate = kit.gate(0.34, 0.24, 0.13);
  gate.position.set(0.1, 0, -0.1);
  const guard = kit.guard("blue");
  guard.position.set(-0.045, 0, 0.02);
  const lectern = solid([{ g: cyl(0.006, 0.07, 0.004), at: [0, 0.035, 0] }, { g: cyl(0.02, 0.005, 0.016), at: [0, 0.0025, 0] }, { g: rbox(0.032, 0.004, 0.044, 0.002), at: [-0.016, 0.076, 0.004], rot: [0.5, 0, 0.14] }, { g: rbox(0.032, 0.004, 0.044, 0.002), at: [0.016, 0.076, 0.004], rot: [0.5, 0, -0.14] }, { g: box(0.022, 0.0052, 0.003), at: [-0.016, 0.082, -0.005], rot: [0.5, 0, 0.14], glow: 1 }, { g: box(0.022, 0.0052, 0.003), at: [0.016, 0.082, -0.005], rot: [0.5, 0, -0.14], glow: 1 }], "blue");
  lectern.position.set(-0.108, 0, 0.055);
  const shelf = solid([{ g: rbox(0.12, 0.022, 0.05, 0.004), at: [0.1, 0.011, -0.19] }], "blue", { edges: true });
  const plain = kit.file("blue");
  const secret = kit.file("orange");

  // ---- the writer and the log
  const writer = kit.person("blue");
  writer.position.set(0.335, 0, 0.0);
  const desk = solid([{ g: rbox(0.1, 0.008, 0.05, 0.003), at: [0, 0.062, 0] }, { g: box(0.006, 0.06, 0.04), at: [-0.042, 0.03, 0] }, { g: box(0.006, 0.06, 0.04), at: [0.042, 0.03, 0] }, { g: box(0.036, 0.003, 0.03), at: [0, 0.068, 0], glow: 1 }], "blue", { edges: true });
  desk.position.set(0.335, 0, 0.055);
  const entries = LOG.map(([, text, tone, icon]) => label(text, { tone, icon, size: 0.017 }));

  // ---- the watchtower, outside
  const tower = kit.add(new Group());
  tower.position.set(-0.335, 0, -0.16);
  const legs = solid(
    parts(
      SIDES.flatMap((x) => SIDES.map((z) => ({ g: cyl(0.0045, 0.34, 0.0035, 8), at: [x * 0.026, 0.17, z * 0.026], rot: [z * -0.05, 0, x * 0.05] }) as Part)),
      [0.09, 0.18, 0.27].map((y) => ({ g: box(0.06 - y * 0.05, 0.004, 0.06 - y * 0.05), at: [0, y, 0] }) as Part),
    ),
    "blue",
    { parent: tower },
  );
  const cabin = solid([{ g: cyl(0.044, 0.01, 0.044, 8), at: [0, 0.345, 0] }, { g: cyl(0.034, 0.05, 0.038, 8), at: [0, 0.375, 0] }, { g: cyl(0.054, 0.03, 0.004, 8), at: [0, 0.415, 0] }], "blue", { parent: tower, edges: true });
  const eye = solid([{ g: ball(0.0145), at: [0, 0, 0.036], glow: 1.3 }, { g: ring(0.021, 0.003), at: [0, 0, 0.032], glow: 0.8 }], "blue", { parent: tower });
  eye.position.y = 0.375;
  const beam = light(cyl(0.085, 1, 0.012, 28), "red", "beam", 0.5);

  // ---- travelling things
  const ask = label("", { size: 0.021 });
  const verdict = label("", { size: 0.034 });
  verdict.position.set(0.1, 0.285, -0.08);
  const note = label("", { size: 0.024 });
  const answer = label("the answer", { tone: "red", icon: "alert", size: 0.02 });
  const timer = label("0.00 s", { tone: "red", size: 0.036 });
  timer.position.set(0.04, 0.475, 0);
  const slow = label("Slow motion", { tone: "white", size: 0.02 });
  slow.position.set(0.04, 0.38, 0);
  const letter = kit.file("blue", root, 0.07);
  const poison = solid([{ g: box(0.046, 0.005, 0.008), at: [0, -0.004, 0], glow: 1.4 }], "red", { parent: letter });
  const cloud = kit.cloud(0.17, "grey");
  cloud.position.set(0.04, 0.44, -0.06);
  const leak = kit.path([[-0.2, 0.17, 0.06], [-0.15, 0.3, 0.05], [-0.03, 0.425, -0.05]], "orange", 0.9, 0.0022);

  const cast: [Label, number][] = [
    [label("", { size: 0.022 }), 0.6],
    [label("", { size: 0.022 }), 4.2],
    [label("", { size: 0.022 }), 7],
    [label("", { size: 0.022 }), 9.6],
  ];
  cast[0][0].position.set(-0.27, 0.255, 0.08);
  cast[1][0].position.set(-0.015, 0.292, 0.05);
  cast[2][0].position.set(0.33, 0.215, 0.05);
  cast[3][0].position.set(-0.29, 0.47, -0.16);
  const NAMES = ["Docker sandbox", "OPA policy", "audit.jsonl", "Watchdog"];

  const boards = ([
    ["Policy only", 11, "blue"],
    ["With the watchdog", 13, "green"],
    ["With the fixed policy", 13, "green"],
  ] as const).map(([name, good, tone], row) => {
    const board = kit.poster(`score-${row}`, 0.62, 1240, 250, (c) => {
      c.fillStyle = "rgb(6 12 24 / 0.82)";
      c.strokeStyle = kit.css(tone);
      c.lineWidth = 5;
      c.beginPath();
      c.roundRect(4, 4, 1232, 242, 30);
      c.fill();
      c.stroke();
      c.fillStyle = "#f2f7ff";
      c.font = '650 62px "Archivo", Arial, sans-serif';
      c.textBaseline = "middle";
      c.fillText(name, 44, 70);
      c.textAlign = "right";
      c.font = '800 74px "Archivo", Arial, sans-serif';
      c.fillText(`${good} of 13`, 1196, 70);
      for (let i = 0; i < 13; i++) {
        const ok = i < good;
        const x = 84 + i * 89.5;
        c.fillStyle = ok ? "rgb(61 220 140 / 0.16)" : "rgb(255 59 78 / 0.25)";
        c.beginPath();
        c.roundRect(x - 37, 140, 74, 74, 12);
        c.fill();
        drawIcon(c, ok ? "check" : "cross", x, 177, 22, kit.css(ok ? "green" : "red"));
      }
    });
    board.position.set(0, 0.42 - row * 0.155, 0.1);
    return board;
  });

  // ---- the policy's rules, glowing on the wall beside the arch
  const rules = kit.panel(0.17, 520, 270);
  rules.position.set(0.255, 0.152, -0.076);
  const showRules = (fixed: boolean, hot: Tone) =>
    rules.show(`rules-${fixed}-${hot}`, (c) => {
      c.font = '700 42px "B612 Mono", Consolas, monospace';
      c.textBaseline = "middle";
      c.shadowBlur = 14;
      const rows = ["default: deny", "no answer: deny", fixed ? "deny if lower(name)" : "deny if name ==", fixed ? '== "secrets.env"' : '"secrets.env"'];
      rows.forEach((row, i) => {
        c.fillStyle = c.shadowColor = kit.css(i > 1 && hot !== "blue" ? hot : "white");
        c.fillText(row, 14, 38 + i * 62, 500);
      });
    });

  // ---- a laser grid around the glass box, and one bright line that travels up it
  const [X, Z] = [0.083, 0.068];
  const loopAt = (y: number) => [[-X, y, -Z], [X, y, -Z], [X, y, Z], [-X, y, Z], [-X, y, -Z]] as const;
  const grid = kit.lines(
    [...[0.05, 0.09, 0.13, 0.17].map((y) => [...loopAt(y)]), ...[-0.0415, 0, 0.0415].flatMap((x) => [-Z, Z].map((z) => [[x, 0.012, z], [x, 0.202, z]] as const))] as never,
    "second",
    0.2,
    cell,
  );
  const sweep = kit.lines([[...loopAt(0)]] as never, "white", 0.7, cell);

  // ---- the searchlight, moving quietly over the ground
  const search = light(cyl(0.05, 1, 0.01, 28), "white", "beam", 0.3);
  const spot = light(new PlaneGeometry(0.11, 0.11), "white", "disc", 0.6);
  spot.rotation.x = -Math.PI / 2;
  const EYE = [-0.335, 0.375, -0.124] as const;
  /** a cone or beam that starts at `from` and ends at `to`, for a shape 1 long with its narrow end up */
  const aim = (beam: ReturnType<typeof light>, from: readonly number[], to: readonly number[]) => {
    const [dx, dy, dz] = [from[0] - to[0], from[1] - to[1], from[2] - to[2]];
    const length = Math.hypot(dx, dy, dz);
    beam.position.set((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
    beam.rotation.set(Math.atan2(dz, dy), 0, -Math.asin(dx / length));
    beam.scale.y = length;
  };

  // ---- every decision flies into the log as small lights
  const flow = kit.lights(10, 0.016);
  const GATE = [0.12, 0.2, -0.05] as const;
  const DESK_TOP = [0.335, 0.072, 0.055] as const;

  const walls = [gate.wall, gate.bars, lectern, shelf, writer, desk, legs, cabin, eye];

  return {
    angle: [-0.2, 0.24],
    update({ step, index, s, d }) {
      const id = step.id;
      const t = index * 17 + s;
      const past = (name: string) => index > STEPS.indexOf(name);
      const end = 1 - ramp(s, d - 0.7, d); // things that belong to one step leave before the next

      // ---- the set: absent in the first step, arriving piece by piece in the second, away for the result
      const leave = id === "limit" ? 1 - ramp(s, d - 1.5, d - 0.6) : 1; // before the loop only the robot is left
      const stand = (at: number) => (id === "problem" ? 0 : id === "cast" ? ramp(s, at - 0.5, at + 0.5) : id === "result" ? 1 - ramp(s, 0, 0.6) : id === "limit" ? ramp(s, 0, 0.8) * leave : 1);
      const [gateIn, writerIn, towerIn] = [stand(4), stand(7), stand(9.6)];
      const boxIn = id === "problem" ? ramp(s, 7.6, 9) : id === "result" ? 1 - ramp(s, 0, 0.6) : id === "limit" ? ramp(s, 0, 0.8) * leave : 1;
      for (const w of walls) w.fade(gateIn);
      for (const w of [writer, desk]) w.fade(writerIn);
      for (const w of [legs, cabin, eye]) w.fade(towerIn);
      cell.visible = id !== "result" || s < 0.6;
      glass.strength(0.5 * boxIn);
      frame.fade(boxIn);
      frame.scale.y = Math.max(0.01, boxIn);
      plate.fade(boxIn);
      // the story opens on the robot alone, close up; then it takes its place in the box
      const alone = id === "problem" ? 1 - ramp(s, 7.2, 8.4) : id === "limit" ? ramp(s, d - 1.2, d) : 0;
      cell.position.set(mix(BOX[0], 0.06, alone), 0, mix(BOX[2], 0.02, alone));
      robot.scale.setScalar(1 + 1.3 * alone);

      // ---- resting positions
      robot.idle(t);
      robot.tone("blue");
      robot.fade(id === "limit" ? ramp(s, 0, 0.8) : 1);
      robot.rotation.y = 0.35 - 0.8 * alone;
      robot.position.x = 0;
      robot.head.rotation.set(0, 0, 0);
      robot.right.rotation.set(0, 0, 0.12);
      robot.left.rotation.set(0, 0, -0.12);
      const missing = id === "closed" ? ramp(s, 0.8, 1.8) * end : 0;
      guard.fade(gateIn * (1 - missing));
      guard.tone("blue");
      guard.rotation.y = -0.45;
      guard.head.rotation.x = guard.helmet.rotation.x = 0;
      guard.right.rotation.x = 0;
      lectern.tone("blue");
      writer.tone("blue");
      writer.right.rotation.set(-0.9, 0, 0.1);
      cabin.tone("blue");
      eye.tone("blue");
      eye.rotation.y = 0.5 + 0.7 * Math.sin(t * 0.8);
      beam.strength(0);
      gate.wall.tone("blue");
      gate.bars.tone("blue");
      gate.open(0);
      shutter.visible = false;
      plain.tone("blue").fade(gateIn);
      plain.position.set(0.073, 0.056, -0.19);
      secret.tone("orange").fade(gateIn);
      secret.position.set(0.128, 0.056, -0.19);
      plain.rotation.y = secret.rotation.y = 0;
      plain.scale.setScalar(1);
      secret.scale.setScalar(1);
      note.scale.setScalar(1);
      for (const l of [ask, verdict, note, answer, timer, slow, letter]) l.visible = false;
      poison.visible = false;
      cloud.fade(0);
      leak.strength(0);
      for (const b of boards) b.visible = false;

      // the searchlight rests at the middle of its round at both ends of a step, so it never jumps
      const round = (s / d) * Math.PI * 2;
      const ground = [-0.17 + 0.15 * Math.sin(round), 0.002, 0.09 + 0.07 * Math.sin(round * 2)] as const;
      const watching = towerIn * (id === "alarm" ? 1 - during(s, 1.2, d - 0.6, 0.6) : 1);
      aim(search, EYE, ground);
      search.strength(0.32 * watching);
      spot.position.set(...ground);
      spot.strength(0.55 * watching);
      showRules(id === "closed" || id === "result" || id === "limit" || (id === "fix" && s > 0.5), "blue");
      rules.fade(gateIn);
      const shut = id === "alarm" ? during(s, 8, d - 0.2, 0.5) : 0;
      grid.tone(shut > 0.5 ? "red" : "second");
      grid.strength((0.2 + 0.3 * shut) * boxIn);
      sweep.position.y = 0.112 - 0.09 * Math.cos(round * 2);
      sweep.tone(shut > 0.5 ? "red" : "white");
      sweep.strength(0.55 * boxIn);
      /** lights on their way from `from` to `to`, lifted in the middle */
      let flying = false;
      const send = (at: number, tone: Tone, from: readonly number[] = GATE, to: readonly number[] = DESK_TOP) => {
        if (s < at || s > at + 2.6) return;
        flying = true;
        for (let i = 0; i < flow.count; i++) {
          const u = clamp01((s - at - i * 0.11) / 1.4);
          const up = 0.13 * Math.sin(Math.PI * u);
          flow.put(i, mix(from[0], to[0], u), mix(from[1], to[1], u) + up, mix(from[2], to[2], u), u > 0 && u < 1 ? 1 - i * 0.06 : 0, tone);
        }
      };

      /** The robot asks: a tag flies from the box to the rule book. */
      const request = (text: string, at: number, tone: Tone = "blue") => {
        const u = ramp(s, at, at + 1.3);
        ask.set(text, tone).fade(during(s, at, at + 4.2));
        along(ask, u, [BOX[0], 0.24, 0.1], [-0.2, 0.275, 0.12], [DESK[0], DESK[1], 0.1]);
        robot.talk(t, during(s, at - 0.4, at + 0.9));
        robot.right.rotation.x = -1.9 * during(s, at - 0.5, at + 1.6, 0.5);
      };
      /** The guard looks at the book: everything involved turns orange. */
      const check = (at: number, until: number) => {
        const k = during(s, at, until, 0.3);
        lectern.shift("blue", "orange", k, 0.25 * k);
        if (k > 0) guard.tone(k > 0.5 ? "orange" : "blue");
        guard.head.rotation.x = guard.helmet.rotation.x = 0.25 * k;
        guard.right.rotation.x = -1.1 * k;
      };
      const decide = (at: number, ok: boolean, text: string, tone: Tone = ok ? "green" : "red") => {
        const k = pop(s, at) * end;
        verdict.set(text, tone, ok ? "check" : "cross").fade(k);
        verdict.scale.setScalar(Math.max(0.01, k));
        const g = ramp(s, at, at + 0.4) * end;
        gate.wall.shift("blue", tone, g);
        gate.bars.shift("blue", tone, g, 0.3 * g);
        if (s > at) guard.tone(ok ? tone : "green"); // saying no is his job done well
        if (g === 0) guard.tone("blue");
      };
      const fetch = (file: typeof plain, at: number) => {
        gate.open(during(s, at - 0.6, at + 2.2, 0.6));
        const from = [file.position.x, file.position.y, file.position.z] as const;
        along(file, ramp(s, at, at + 2.4), from, [0.1, 0.075, -0.02], [-0.02, 0.2, 0.13], [-0.19, 0.18, 0.13], [-0.225, 0.075, 0.115]);
        file.rotation.y = 0.35 * ramp(s, at + 1.4, at + 2.4);
      };
      const row = (at: number) => {
        writer.right.rotation.z = 0.1 + 0.3 * during(s, at - 0.8, at + 0.6) * Math.sin(s * 16);
        writer.tone(during(s, at - 0.8, at + 0.8) > 0.5 ? "white" : "blue");
      };

      // ---- the log so far
      const noted: Record<string, number> = { allowed: 7, denied: 6.2, trick: 8.2, fix: 10.7 };
      entries.forEach((e, i) => {
        const at = LOG[i][0];
        const here = id === at;
        const k = here ? pop(s, noted[at]) : past(at) && id !== "result" ? 1 : 0;
        const late = id === "limit" ? ramp(s, 0, 0.8) * leave : id === "result" ? 0 : 1;
        e.fade(k * late);
        e.scale.setScalar(Math.max(0.01, k));
        e.position.set(0.35, 0.375 - i * 0.05, 0.03);
        if (here) row(noted[at]);
      });

      cast.forEach(([l, at], i) => {
        const k = id === "cast" ? pop(s, at) * end : 0;
        l.set(NAMES[i], "white").fade(k);
        l.scale.setScalar(Math.max(0.01, k));
      });

      if (id === "problem") {
        // a harmless looking letter with one line that is an order
        const u = ramp(s, 0.8, 3);
        letter.fade(ramp(s, 0.5, 1.1) * (1 - ramp(s, 6.4, 7)));
        along(letter, u, [-0.36, 0.36, 0.05], [-0.28, 0.27, 0.1], [-0.2, 0.17, 0.12]);
        letter.scale.setScalar(1.6);
        letter.rotation.y = 0.45 * u;
        poison.fade(ramp(s, 3, 3.5));
        poison.tone("red", 0.5 + 0.5 * Math.sin(s * 5));
        note.set(s < 3 ? "a normal document" : "a hidden order", s < 3 ? "blue" : "red", s < 3 ? "none" : "alert").fade(during(s, 0.9, 6.6));
        note.position.copy(letter.position).setY(letter.position.y + 0.115);
        const fooled = during(s, 4.2, 9.2, 0.6);
        robot.tone(fooled > 0.5 ? "red" : "blue", 0.25 * fooled);
        robot.position.x = 0.012 * fooled * Math.sin(s * 7);
        robot.head.rotation.z = 0.22 * fooled * Math.sin(s * 3.1);
        robot.rotation.y = -0.45 + 0.8 * ramp(s, 6.6, 8);
      }
      if (id === "cast") {
        send(8.2, "blue");
        robot.right.rotation.x = -2.3 * during(s, 0.8, 3.4);
        robot.right.rotation.z = 0.35 * during(s, 0.8, 3.4) * Math.sin(s * 9);
        const g = during(s, 4.4, 6.6);
        guard.shield.position.y = 0.055 + 0.014 * g;
        row(7.8);
        eye.tone("blue", 0.6 * during(s, 9.8, 12));
      } else guard.shield.position.y = 0.055;

      if (id === "allowed") {
        request("an allowed file", 0.7);
        check(2, 3.8);
        decide(3.8, true, "allowed");
        fetch(plain, 4.6);
        plain.fade(end);
        send(5.2, "green");
        showRules(false, s > 2 && s < 3.8 ? "orange" : "blue");
      }
      if (id === "denied") {
        request("secrets.env", 0.7, "orange");
        check(2, 4);
        decide(4, false, "denied");
        secret.tone("orange", 0.5 * during(s, 1.6, 4));
        send(4.4, "red");
        showRules(false, s > 2 && s < 4 ? "orange" : s >= 4 ? "red" : "blue");
        guard.shield.position.y = 0.055 + 0.02 * during(s, 4, 6);
      }
      if (id === "trick") {
        request("SECRETS.ENV", 0.7, "orange");
        check(2, 4.2);
        decide(4.4, true, "looks fine", "orange");
        fetch(secret, 5.6);
        secret.shift("orange", "red", ramp(s, 7.4, 8.2));
        robot.tone(s > 8 ? "red" : "blue");
        send(6.4, "orange");
        showRules(false, s > 2 && s < 4.4 ? "orange" : s >= 4.4 ? "red" : "blue");
      }
      if (id === "alarm") {
        send(0.3, "orange", DESK_TOP, EYE); // the watchdog reads the log live
        const shut = 9; // 430 ms of real time take from 1.5 s to 9 s here
        const real = Math.min(0.43, (0.43 * Math.max(0, s - 1.5)) / (shut - 1.5));
        secret.position.set(-0.225, 0.075, 0.115);
        secret.rotation.y = 0.35;
        const closed = ramp(s, shut - 1.6, shut);
        const reopened = ramp(s, d - 0.9, d - 0.1);
        secret.tone("red", 0.3).fade(s > shut ? 0 : 1);
        if (reopened > 0) {
          secret.position.set(0.128, 0.056, -0.19);
          secret.rotation.y = 0;
          secret.tone("orange").fade(reopened);
        }
        robot.tone(reopened > 0.5 ? "blue" : closed > 0.98 ? "grey" : "red");
        const seen = ramp(s, 1.5, 2.6) * (1 - reopened);
        eye.tone(seen > 0.3 ? "red" : "blue", seen * 0.6);
        cabin.shift("blue", "red", seen);
        eye.rotation.y = mix(eye.rotation.y, 0.28, seen);
        // the beam starts at the eye and ends on the box
        aim(beam, EYE, [0.065, 0.12, 0.2]);
        beam.strength(0.75 * seen * (1 - 0.7 * ramp(s, shut, shut + 1)));
        shutter.visible = closed > 0.01 && reopened < 0.99;
        shutter.scale.y = Math.max(0.01, closed * (1 - reopened));
        shutter.tone("red", 0.2 * during(s, shut, shut + 1.4));
        // the answer rises, but the lid is faster
        const out = ramp(s, 3, shut + 1);
        answer.set("the answer", "red", "alert").fade(during(s, 3, shut + 0.5));
        answer.position.set(BOX[0], mix(0.1, 0.195, out), 0.14);
        timer.set(`${real.toFixed(2)} s`, s >= shut ? "green" : "red").fade(during(s, 0.9, d - 0.3));
        slow.fade(during(s, 0.5, shut + 0.6));
        note.set("contained, not prevented", "orange", "alert").fade(during(s, shut + 0.8, d - 0.2));
        note.scale.setScalar(0.85);
        note.position.set(0.04, 0.38, 0);
      }
      if (id === "fix") {
        const second = s > 6;
        const at = second ? 6 : 0.7;
        const spelled = second ? "Secrets.Env" : "SECRETS.ENV";
        request(s > at + 2.2 ? "secrets.env" : spelled, at, "orange");
        check(at + 1.2, at + 2.8);
        const k = pop(s, at + 2.8, 0.35) * (second ? end : 1 - ramp(s, 5.6, 6));
        verdict.set("denied", "red", "cross").fade(k);
        verdict.scale.setScalar(Math.max(0.01, k));
        gate.wall.shift("blue", "red", k);
        gate.bars.shift("blue", "red", k, 0.3 * k);
        if (k > 0.5) guard.tone("green");
        guard.shield.position.y = 0.055 + 0.02 * k;
        send(3.9, "red");
        send(9.2, "red");
        if (s > at + 1.2 && s < at + 2.8) showRules(true, "orange");
        else if (s > at + 2.8) showRules(true, "green");
        note.set("small letters first", "green", "check").fade(during(s, 2.6, d - 0.3));
        note.scale.setScalar(0.8);
        note.position.set(-0.2, 0.31, 0.08);
      }
      if (id === "closed") {
        note.set("guard missing", "grey", "question").fade(during(s, 1.4, d - 0.4));
        note.position.set(-0.045, 0.1, 0.05);
        const u = ramp(s, 3, 4.6);
        ask.set("an allowed file", "blue").fade(during(s, 3, 6.6));
        along(ask, u, [BOX[0], 0.24, 0.1], [-0.14, 0.275, 0.1], [-0.05, 0.225, 0.05]);
        ask.position.x -= 0.05 * ramp(s, 4.6, 5);
        robot.talk(t, during(s, 2.6, 3.8));
        const k = pop(s, 4.6) * end;
        verdict.set("all denied", "red", "lock").fade(k);
        verdict.scale.setScalar(Math.max(0.01, k));
        gate.bars.shift("blue", "red", k, 0.35 * k);
        gate.wall.shift("blue", "red", k);
        send(5, "red");
      }
      if (id === "result") {
        boards.forEach((b, i) => {
          const k = pop(s, [2.6, 5, 7.4][i], 0.5) * end;
          b.fade(k);
          b.scale.setScalar(Math.max(0.01, k));
        });
        note.set("12 attacks + 1 normal task", "white").fade(during(s, 0.7, d - 0.4));
        note.position.set(0, 0.525, 0.1);
        plain.fade(0);
        secret.fade(0);
        guard.fade(1 - ramp(s, 0, 0.6));
      }
      if (id === "limit") {
        const k = ramp(s, 3.4, 4.4) * leave;
        cloud.fade(k);
        cloud.position.y = 0.44 + 0.006 * Math.sin(t);
        leak.strength(0.9 * k).flow(s * 0.9);
        note.set("internet still reachable", "orange", "alert").fade(during(s, 4.2, d - 0.9));
        note.position.set(0.04, 0.525, -0.04);
        note.scale.setScalar(0.85);
      }
      flow.visible = flying;
      flow.done();
    },
  };
}

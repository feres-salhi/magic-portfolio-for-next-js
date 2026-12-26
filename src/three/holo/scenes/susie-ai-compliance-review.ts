// SÜSIE: a pop-up book. Everything is folded from matte paper; a report travels past a guard, a privacy airlock, an archive and a wax seal.
import { BufferAttribute, BufferGeometry, Group, IcosahedronGeometry, OctahedronGeometry, Path } from "three";
import { stepSeconds } from "../../../content/holograms";
import { story } from "../../../content/stories/susie-ai-compliance-review";
import { box, cyl, drawIcon, during, type HoloScene, type Kit, type Label, mix, pop, ramp, slab, type Tone, type World } from "../kit";

export const world: World = {
  // blue = ivory paper, second = burgundy, grey = tan paper
  tones: { blue: 0xe9dcc0, second: 0x7b1a32, orange: 0xe08a22, red: 0xe8231f, green: 0x3c9a55, grey: 0x9d8b70, white: 0xfff6e2 },
  beam: 0xe9dcc0,
  back: [0x2e0c16, 0x0b0306],
  body: { ambient: 0.5, diffuse: 0.66, rim: 0, scan: 0, grain: 0.09 },
  card: { fill: "rgb(246 237 216 / 0.97)", text: "#4a0d1f", round: 0.08, line: 4 },
  build: "own",
  cone: null,
  dust: 0,
  gather: false,
  sway: [0.035, 0.22],
};

const IDS = story.steps.map((s) => s.id);
const START = story.steps.map((_, i) => story.steps.slice(0, i).reduce((a, s) => a + stepSeconds(s), 0));
const LOOP = story.steps.reduce((a, s) => a + stepSeconds(s), 0);
/** where the report stands in each step: x, y, z, size */
const POSE: [number, number, number, number][] = [
  [-0.03, 0.04, 0.09, 1.55],
  [-0.03, 0.03, 0.1, 0.9],
  [-0.02, 0.03, 0.07, 1.15],
  [-0.04, 0.035, 0.09, 1.7],
  [-0.16, 0.035, 0.09, 1.55],
  [-0.02, 0.035, 0.09, 1.55],
  [-0.08, 0.035, 0.09, 1.6],
  [-0.3, 0.03, 0.05, 0.85],
  [-0.3, 0.03, 0.05, 0.85],
  [-0.03, 0.035, 0.09, 1.65],
];

/** a domino mask with two eye holes, `w` wide */
const mask = (w: number) =>
  slab(0.004, (s) => {
    const h = w * 0.34;
    s.moveTo(-w / 2, h * 0.35).quadraticCurveTo(-w * 0.25, h * 0.75, 0, h * 0.4).quadraticCurveTo(w * 0.25, h * 0.75, w / 2, h * 0.35);
    s.quadraticCurveTo(w * 0.36, -h * 0.7, w * 0.13, -h * 0.55).quadraticCurveTo(0, -h * 0.1, -w * 0.13, -h * 0.55).quadraticCurveTo(-w * 0.36, -h * 0.7, -w / 2, h * 0.35);
    for (const x of [-0.2, 0.2]) {
      const eye = new Path();
      eye.absellipse(x * w, 0, w * 0.085, h * 0.17, 0, Math.PI * 2, true, x * 0.6);
      s.holes.push(eye);
    }
  });

/** flat triangles, each with its own normal, so that every fold shows */
function folded(...tris: number[][]) {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(tris.flat()), 3));
  g.computeVertexNormals();
  return g;
}

export default function susie(kit: Kit): HoloScene {
  const { solid, label, panel } = kit;
  const stage = kit.add(new Group());
  stage.position.y = 0.03;
  const group = (parent: Group = stage) => kit.add(new Group(), parent);

  // ---- the open book
  const halves = [-1, 1].map((side) => {
    const hinge = group();
    const leaf = group(hinge);
    leaf.rotation.z = side * 0.035;
    solid([{ g: box(0.405, 0.008, 0.39), at: [side * 0.2025, -0.016, -0.02] }], "second", { parent: leaf });
    solid(
      [
        { g: box(0.39, 0.006, 0.372), at: [side * 0.196, -0.009, -0.02] },
        { g: box(0.385, 0.004, 0.366), at: [side * 0.1935, -0.002, -0.02] },
      ],
      "blue",
      { parent: leaf },
    );
    solid(
      Array.from({ length: 5 }, (_, i) => ({ g: box(0.09 + ((i * 37) % 5) * 0.014, 0.0008, 0.005), at: [side * 0.27, 0.0004, 0.05 + i * 0.022] as const })),
      "grey",
      { parent: leaf },
    );
    return { hinge, side };
  });
  solid([{ g: box(0.005, 0.002, 0.366), at: [0, 0, -0.02] }], "grey", { parent: stage });

  /** parts that stand up from the pages: k 0 lies flat, 1 stands */
  const ups: { g: Group; k: number; order: number }[] = [];
  const up = (x: number, z: number, order: number) => {
    const g = group();
    g.position.set(x, 0, z);
    const u = { g, k: 1, order };
    ups.push(u);
    return u;
  };
  const stand = (u: (typeof ups)[number], k: number) => {
    u.k = k;
    u.g.visible = k > 0.02;
    u.g.rotation.x = -(1 - k) * 1.55;
  };

  // ---- the archive: a folded screen of burgundy card with shelves that move
  const archive = up(0, -0.18, 0);
  solid(
    Array.from({ length: 8 }, (_, i) => ({
      g: box(0.084, i === 3 || i === 4 ? 0.29 : i === 2 || i === 5 ? 0.262 : 0.232, 0.004),
      at: [-0.273 + i * 0.078, (i === 3 || i === 4 ? 0.29 : i === 2 || i === 5 ? 0.262 : 0.232) / 2, (i % 2 ? 0.008 : -0.008) - 0.012] as const,
      rot: [0, i % 2 ? 0.38 : -0.38, 0] as const,
    })),
    "second",
    { parent: archive.g },
  );
  const shelves = [0.062, 0.132, 0.202].map((y, row) =>
    [-1, 1].map((side) => {
      const g = group(archive.g);
      const books = (odd: number) =>
        Array.from({ length: 13 }, (_, i) => i)
          .filter((i) => (i % 3 === 1 ? 1 : 0) === odd)
          .map((i) => {
            const h = 0.034 + ((i * 7 + row * 3 + side + 9) % 5) * 0.004;
            return { g: box(0.013, h, 0.022), at: [side * (0.016 + i * 0.0165), y + h / 2 + 0.004, 0.012] as const, rot: [0, 0, (i * 5 + row) % 11 === 0 ? 0.14 : 0] as const };
          });
      solid(books(0), "grey", { parent: g });
      solid([...books(1), { g: box(0.222, 0.005, 0.036), at: [side * 0.115, y, 0.01] }], "blue", { parent: g });
      return { g, side, row };
    }),
  );

  // ---- the conveyor: a pleated paper belt
  const belt = up(0, 0.1, 1);
  solid([{ g: box(0.7, 0.008, 0.07), at: [0, 0.012, 0] }], "grey", { parent: belt.g });
  const pleats = solid(
    Array.from({ length: 23 }, (_, i) => ({ g: cyl(0.0055, 0.066, 0.0055, 3), at: [-0.34 + i * 0.03, 0.018, 0] as const, rot: [Math.PI / 2, 0, 0] as const })),
    "blue",
    { parent: belt.g },
  );
  solid([-0.355, 0.355].map((x) => ({ g: cyl(0.018, 0.08, 0.018, 8), at: [x, 0.012, 0] as const, rot: [Math.PI / 2, 0, 0] as const })), "second", { parent: belt.g });

  // ---- the report: the one page the story follows
  const report = up(POSE[0][0], POSE[0][2], 2);
  const page = group(report.g);
  const sheet = group(page);
  solid([{ g: slab(0.004, (s) => void s.moveTo(-0.06, 0).lineTo(0.06, 0).lineTo(0.06, 0.137).lineTo(0.037, 0.16).lineTo(-0.06, 0.16).closePath()) }], "white", { parent: sheet });
  solid([{ g: folded([0.06, 0.137, 0.0025, 0.037, 0.16, 0.0025, 0.035, 0.134, 0.006]) }], "grey", { parent: sheet });
  const paper = panel(0.11, 440, 580, sheet);
  paper.position.set(0, 0.074, 0.0036);
  const content = (which: "raw" | "changed" | "free") =>
    paper.show(`page-${which}`, (c) => {
      c.textBaseline = "middle";
      c.fillStyle = "#7b1a32";
      c.font = '800 54px "Archivo", Arial, sans-serif';
      c.fillText(which === "free" ? "Note" : "Report", 26, 52);
      c.fillRect(26, 92, 388, 6);
      c.font = '650 38px "Archivo", Arial, sans-serif';
      c.fillStyle = "#2d2118";
      const line = (text: string, y: number) => c.fillText(text, 26, y);
      if (which === "free") {
        line("We spoke with", 180);
        c.fillStyle = "#b9b0a2";
        c.fillRect(20, 216, 200, 56);
        c.fillStyle = "#2d2118";
        line("Beispiel", 244);
        line("about the case", 308);
        line("yesterday.", 372);
      } else {
        line("Herr Max Muster", 160);
        line("SV 00 000000 M 000", 260);
        line("IBAN DE00 0000 0000", 360);
        if (which === "changed") {
          c.fillStyle = "#ffc9bd";
          c.fillRect(196, 426, 46, 58);
        }
        c.font = '800 46px "Archivo", Arial, sans-serif';
        c.fillStyle = "#2d2118";
        line("EUR 1,", 456);
        const x = 26 + c.measureText("EUR 1,").width;
        c.fillStyle = which === "changed" ? "#c4120e" : "#2d2118";
        c.fillText(which === "changed" ? "940.00" : "840.00", x, 456);
      }
      c.fillStyle = "#cdbfa4";
      for (const y of which === "free" ? [446, 496] : [530]) c.fillRect(26, y, 300, 10);
    });
  // masks fold down over the three private lines
  const masks = [0.107, 0.082, 0.057].map((y) => {
    const g = group(sheet);
    g.position.set(-0.004, y + 0.012, 0.007);
    const m = solid([{ g: mask(0.088), at: [0, -0.012, 0] }, { g: box(0.002, 0.012, 0.003), at: [0, -0.008, 0.003] }], "second", { parent: g });
    m.scale.y = 0.58;
    return { g, m };
  });
  // the wax seal, in two ragged halves
  const seal = group(sheet);
  seal.position.set(0.056, 0.022, 0.009);
  const halfSeal = (side: number) => {
    const g = group(seal);
    const crack: [number, number][] = [[0, 0.024], [0.005, 0.012], [-0.004, 0.003], [0.004, -0.009], [-0.002, -0.024]];
    const m = solid(
      [
        {
          g: slab(0.008, (s) => {
            s.moveTo(...crack[0]);
            for (let i = 1; i <= 8; i++) {
              const a = Math.PI / 2 - side * (i / 8) * Math.PI;
              const r = i === 8 ? 0.024 : 0.024 + (i % 2) * 0.003;
              s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            }
            for (const p of crack.slice(1, -1).reverse()) s.lineTo(...p);
          }),
        },
        { g: slab(0.004, (s) => void s.moveTo(0, 0.013).lineTo(side * 0.013, 0).lineTo(0, -0.013).closePath()), at: [side * 0.0022, 0, 0.005] },
      ],
      "second",
      { parent: g },
    );
    return { g, m, side };
  };
  const wax = [halfSeal(-1), halfSeal(1)];

  // ---- the guard: a folded stop sign beside the belt
  const guard = up(-0.265, 0.045, 1);
  solid([{ g: cyl(0.005, 0.11, 0.005, 4), at: [0, 0.055, 0] }, { g: cyl(0.02, 0.012, 0.012, 4), at: [0, 0.006, 0] }], "second", { parent: guard.g });
  const sign = group(guard.g);
  sign.position.y = 0.145;
  const plate = solid([{ g: cyl(0.045, 0.007, 0.045, 8), rot: [Math.PI / 2, Math.PI / 8, 0] }], "blue", { parent: sign });
  const signRim = solid([{ g: slab(0.004, (s) => { s.absarc(0, 0, 0.05, 0, Math.PI * 2, false); }), at: [0, 0, -0.006] }], "second", { parent: sign });
  const cross = solid([-1, 1].map((k) => ({ g: box(0.054, 0.011, 0.005), at: [0, 0, 0.006] as const, rot: [0, 0, (k * Math.PI) / 4] as const })), "white", { parent: sign });
  const tick = solid([{ g: box(0.022, 0.011, 0.005), at: [-0.014, -0.006, 0.006], rot: [0, 0, -0.8] }, { g: box(0.044, 0.011, 0.005), at: [0.01, 0.002, 0.006], rot: [0, 0, 0.8] }], "white", { parent: sign });
  // a broken input: a crumpled page
  const crumple = group();
  solid([{ g: new IcosahedronGeometry(0.035, 0) }, { g: new IcosahedronGeometry(0.026, 0), at: [0.016, 0.01, 0.01], rot: [0.7, 0.4, 0.2] }, { g: new IcosahedronGeometry(0.022, 0), at: [-0.018, -0.006, 0.012], rot: [0.2, 1.1, 0.6] }], "blue", { parent: crumple });

  // ---- paper people, folded from a square cone and an eight sided head
  const figure = (parent: Group, tone: Tone) => {
    const body = solid([{ g: cyl(0.036, 0.09, 0.004, 4), at: [0, 0.045, 0], rot: [0, Math.PI / 4, 0] }], tone, { parent });
    const head = solid([{ g: new OctahedronGeometry(0.023), at: [0, 0.108, 0] }], "blue", { parent });
    const arm = group(parent);
    arm.position.set(-0.016, 0.066, 0.012);
    solid([{ g: folded([0, 0.006, 0, -0.045, -0.02, 0.01, 0, -0.016, 0.004]) }], tone, { parent: arm });
    return { body, head, arm };
  };
  const team = up(0, -0.01, 3);
  const mates = [0.15, 0.22, 0.29].map((x, i) => {
    const g = group(team.g);
    g.position.set(x, 0, i === 0 ? 0.075 : 0.04);
    return figure(g, i === 0 ? "second" : "grey");
  });
  const reviewer = up(0.27, 0.03, 3);
  const person = figure(reviewer.g, "second");

  // ---- the AI helper: an origami crane
  const crane = group();
  solid(
    [
      { g: folded([-0.052, 0, 0, 0, -0.03, 0, 0, 0.004, 0.018], [-0.052, 0, 0, 0, 0.004, -0.018, 0, -0.03, 0], [0, 0.004, 0.018, 0, -0.03, 0, 0.04, 0.008, 0], [0, -0.03, 0, 0, 0.004, -0.018, 0.04, 0.008, 0]) },
      { g: folded([0.03, 0, 0, 0.072, 0.05, 0, 0.018, 0.006, 0], [0.072, 0.05, 0, 0.098, 0.035, 0, 0.066, 0.038, 0], [-0.035, 0, 0, -0.092, 0.048, 0, -0.018, 0.006, 0]) },
    ],
    "white",
    { parent: crane },
  );
  const wings = [-1, 1].map((side) => {
    const w = group(crane);
    solid([{ g: folded([-0.026, 0, 0, 0.022, 0, 0, 0.012, 0.012, side * 0.095], [0.022, 0, 0, 0.03, -0.002, side * 0.03, 0.012, 0.012, side * 0.095]) }], "blue", { parent: w });
    return { w, side };
  });

  // ---- the airlock: a portal of folded card around the page
  const lock = up(-0.04, 0.072, 3);
  solid(
    [
      ...[-1, 1].flatMap((k) => [
        { g: box(0.042, 0.31, 0.004), at: [k * 0.138, 0.155, 0] as const, rot: [0, -k * 0.55, 0] as const },
        { g: box(0.042, 0.31, 0.004), at: [k * 0.17, 0.155, 0] as const, rot: [0, k * 0.55, 0] as const },
        { g: box(0.166, 0.03, 0.004), at: [k * 0.078, 0.328, 0] as const, rot: [0, 0, -k * 0.2] as const },
      ]),
    ],
    "second",
    { parent: lock.g },
  );
  const door = group(lock.g);
  door.position.set(0.15, 0, 0.012);
  const doorLeaf = solid([{ g: box(0.07, 0.2, 0.004), at: [-0.035, 0.11, 0] }], "red", { parent: door });
  const doorFold = solid([{ g: box(0.004, 0.18, 0.002), at: [-0.035, 0.11, 0.004] }], "white", { parent: door });

  // ---- the rulebook section that comes out of the archive
  const rule = group();
  solid([{ g: box(0.19, 0.135, 0.004), at: [0, 0, -0.003] }, { g: box(0.192, 0.012, 0.006), at: [0, 0.072, -0.002] }], "blue", { parent: rule });
  const ruleText = panel(0.18, 720, 500, rule);
  ruleText.position.z = 0.002;
  const quote = (ok: boolean) =>
    ruleText.show(`rule-${ok}`, (c) => {
      c.textBaseline = "middle";
      c.fillStyle = "#7b1a32";
      c.font = '800 62px "Archivo", Arial, sans-serif';
      c.fillText("Rulebook", 30, 60);
      c.fillRect(30, 108, 660, 7);
      c.font = '700 54px "Archivo", Arial, sans-serif';
      const row = (name: string, a: string, y: number, same: boolean) => {
        c.fillStyle = "#6b5b49";
        c.fillText(name, 30, y);
        c.fillStyle = same ? "#c7ecc9" : "#ffd8a8";
        c.fillRect(196, y - 40, 500, 80);
        c.fillStyle = "#2d2118";
        c.fillText(a, 212, y);
      };
      // obviously invented wording
      row("book", "“Field A is 8 digits”", 210, true);
      row("AI", ok ? "“Field A is 8 digits”" : "“Field A is 9 digits”", 340, ok);
      drawIcon(c, ok ? "check" : "question", 360, 440, 40, ok ? "#2f7d44" : "#c46d0c");
    });
  const slip = group();
  solid([{ g: box(0.05, 0.034, 0.003) }, { g: box(0.036, 0.005, 0.005) }], "orange", { parent: slip });

  // ---- the heavy stamp and the ledger chain
  const stamp = group();
  solid(
    [
      { g: cyl(0.036, 0.012, 0.036, 8), at: [0, 0.006, 0] },
      { g: cyl(0.031, 0.012, 0.031, 8), at: [0, 0.018, 0], glow: 0.45 },
      { g: cyl(0.03, 0.012, 0.016, 8), at: [0, 0.028, 0] },
      { g: cyl(0.009, 0.038, 0.009, 8), at: [0, 0.052, 0] },
      { g: new OctahedronGeometry(0.024), at: [0, 0.085, 0] },
    ],
    "second",
    { parent: stamp },
  );
  const chain = group();
  const links = [0, 1, 2, 3, 4].map((i) => {
    const g = group(chain);
    g.position.set(i * 0.027, 0, 0);
    solid([{ g: slab(i % 2 ? 0.01 : 0.005, (s) => { s.absarc(0, 0, 0.019, 0, Math.PI * 2, false); const h = new Path(); h.absarc(0, 0, 0.011, 0, Math.PI * 2, true); s.holes.push(h); }) }], i % 2 ? "grey" : "blue", { parent: g });
    g.scale.y = i % 2 ? 0.55 : 1;
    return g;
  });

  // ---- a second report that was never handed in
  const other = up(0.2, 0.07, 3);
  solid([{ g: box(0.11, 0.15, 0.004), at: [0, 0.085, 0] }], "blue", { parent: other.g });
  solid([0.13, 0.1, 0.07].map((y) => ({ g: box(0.074, 0.008, 0.002), at: [-0.004, y, 0.004] as const })), "grey", { parent: other.g });

  // ---- cards with the numbers
  const tray = up(0.08, 0.1, 3);
  solid([{ g: box(0.39, 0.215, 0.005), at: [0, 0.135, -0.004] }, { g: box(0.05, 0.07, 0.004), at: [-0.14, 0.03, -0.026], rot: [-0.5, 0, 0] }, { g: box(0.05, 0.07, 0.004), at: [0.14, 0.03, -0.026], rot: [-0.5, 0, 0] }], "blue", { parent: tray.g });
  const values = panel(0.38, 1140, 620, tray.g);
  values.position.set(0, 0.135, 0.001);
  const grid = (masked: number) =>
    values.show(`tray-${masked}`, (c) => {
      c.textBaseline = "middle";
      c.textAlign = "center";
      c.fillStyle = "#7b1a32";
      c.font = '800 66px "Archivo", Arial, sans-serif';
      c.fillText("19 planted values", 570, 60);
      for (let i = 0; i < 19; i++) {
        const [x, y] = i < 10 ? [75 + i * 110, 225] : [130 + (i - 10) * 110, 420];
        const hidden = i < 13 ? i < masked : i === 13 ? masked === 19 : i < masked + 1;
        const leak = i === 13 && masked === 18;
        c.fillStyle = leak ? "#e8231f" : hidden ? "#d9ccae" : "#fffaf0";
        c.fillRect(x - 46, y - 70, 92, 140);
        if (hidden) {
          c.fillStyle = "#7b1a32";
          c.beginPath();
          c.ellipse(x, y, 40, 22, 0, 0, 7);
          c.fill();
          c.fillStyle = "#d9ccae";
          for (const k of [-16, 16]) c.beginPath(), c.ellipse(x + k, y, 9, 7, 0, 0, 7), c.fill();
        } else if (leak) drawIcon(c, "cross", x, y, 32, "#fff6e2");
        else {
          c.fillStyle = "#6b5b49";
          for (const k of [-24, 0, 24]) c.fillRect(x - 30, y + k - 5, 60, 10);
        }
      }
      c.fillStyle = "#4a0d1f";
      c.font = '650 46px "Archivo", Arial, sans-serif';
      if (masked >= 18) c.fillText(masked === 19 ? "all hidden" : "one still readable", 570, 565);
    });
  const board = up(0.08, 0.1, 3);
  solid([{ g: box(0.39, 0.215, 0.005), at: [0, 0.135, -0.004] }, { g: box(0.05, 0.07, 0.004), at: [-0.14, 0.03, -0.026], rot: [-0.5, 0, 0] }, { g: box(0.05, 0.07, 0.004), at: [0.14, 0.03, -0.026], rot: [-0.5, 0, 0] }], "blue", { parent: board.g });
  const score = panel(0.38, 1140, 620, board.g);
  score.position.set(0, 0.135, 0.001);
  const tally = (n: number) =>
    score.show(`score-${n}`, (c) => {
      c.textBaseline = "middle";
      c.textAlign = "center";
      c.fillStyle = "#7b1a32";
      c.font = '800 84px "Archivo", Arial, sans-serif';
      c.fillText(`${n} of 14 stopped`, 570, 78);
      for (let i = 0; i < 14; i++) {
        const x = 150 + (i % 7) * 140;
        const y = i < 7 ? 230 : 380;
        c.fillStyle = i < n ? "#2f7d44" : "#e3d8c0";
        c.fillRect(x - 58, y - 58, 116, 116);
        if (i < n) drawIcon(c, "check", x, y, 38, "#fff6e2");
      }
      c.fillStyle = "#4a0d1f";
      c.font = '650 52px "Archivo", Arial, sans-serif';
      c.fillText("10 software bugs + 4 malicious inputs", 570, 535);
    });

  // ---- words
  const tag = (x: number, y: number, z: number, size = 0.024) => {
    const l = label("", { tone: "second", size });
    l.position.set(x, y, z);
    return l;
  };
  const say = (l: Label, text: string, k: number, tone: Tone = "second", icon: "check" | "cross" | "question" | "alert" | "person" | "lock" | "none" = "none") => {
    l.set(text, tone, icon).fade(k);
    l.scale.setScalar(0.7 + 0.3 * Math.min(1.1, k));
  };
  const main = tag(0, 0.45, 0.02, 0.03);
  const second = tag(0, 0.39, 0.02);
  const parts = [tag(-0.27, 0.215, 0.05, 0.021), tag(-0.11, 0.3, 0.02, 0.021), tag(0.1, 0.3, 0.02, 0.021), tag(0.27, 0.215, 0.05, 0.021)];

  return {
    angle: [0.14, 0.34],
    update({ step, index, s, d, calm }) {
      const id = step.id;
      const T = START[index] + s;
      const cycle = (n: number) => ((T / LOOP) * n * Math.PI * 2);
      const last = IDS.length - 1;
      const out = 1 - ramp(s, d - 0.7, d);
      /** true progress of something that happens at `a` and leaves before the step ends */
      const shown = (a: number, b = d) => ramp(s, a, a + 0.4) * (1 - ramp(s, b - 0.45, b));
      const inStep = (name: string, a = 0.2, len = 0.8) => (id === name ? ramp(s, a, a + len) * (1 - ramp(s, d - 0.7, d)) : 0);

      // ---- the set
      for (const h of halves) h.hinge.rotation.z = 0;
      stand(archive, 1);
      stand(belt, 1);
      stand(report, 1);
      stand(guard, 1);
      stand(lock, inStep("airlock"));
      stand(team, inStep("cast", 0.3));
      stand(reviewer, Math.max(id === "quote" ? ramp(s, 7.4, 8.2) : 0, id === "seal" ? 1 - ramp(s, d - 0.7, d) : 0));
      stand(tray, inStep("flaw"));
      stand(board, inStep("result"));
      stand(other, id === "tamper" ? ramp(s, 7.2, 8.2) * out : 0);
      const part = id === "quote" ? during(s, 0.8, d - 0.2, 1.4) : 0;
      for (const [row, halvesOfRow] of shelves.entries()) for (const h of halvesOfRow) h.g.position.x = h.side * (0.004 + 0.009 * (1 + Math.sin(cycle(9 + row * 2) + row * 2.1)) + 0.05 * part * (row === 1 ? 1 : 0.35));
      pleats.position.x = 0.03 * (((T / LOOP) * Math.round(LOOP * 0.7)) % 1);

      // ---- the report glides from where the last step left it
      const from = POSE[Math.max(0, index - 1)];
      const to = POSE[index];
      const glide = ramp(s, 0, 1.3);
      const home = id === "limit" ? ramp(s, d - 1.7, d - 0.3) : 0;
      const at = to.map((v, k) => mix(mix(from[k], v, glide), POSE[0][k], home));
      report.g.position.set(at[0], at[1], at[2]);
      page.scale.setScalar(at[3]);
      page.rotation.z = calm ? 0 : 0.008 * Math.sin(cycle(31));
      // turning the page swaps what is written on it, edge on
      let which: "raw" | "changed" | "free" = "raw";
      let turn = 0;
      const flip = (a: number, before: typeof which, after: typeof which) => {
        const u = ramp(s, a, a + 1);
        which = u < 0.5 ? before : after;
        turn = (u < 0.5 ? u : u - 1) * Math.PI;
      };
      if (id === "tamper") flip(1.4, "raw", "changed");
      if (id === "flaw") flip(0, "changed", "raw");
      if (id === "limit") s < d / 2 ? flip(0.4, "raw", "free") : flip(d - 2.1, "free", "raw");
      sheet.rotation.y = turn;
      paper.fade(1);
      content(which);

      // ---- masks
      masks.forEach((m, i) => {
        let k = 0;
        if (id === "airlock") k = ramp(s, 2.6 + i * 1.6, 3.5 + i * 1.6);
        else if (id === "quote" || id === "seal" || id === "tamper" || id === "flaw" || id === "result") k = 1;
        else if (id === "limit") k = 1 - ramp(s, 0, 0.7);
        m.g.rotation.x = -(1 - k) * 2.2;
        m.g.scale.setScalar(0.5 + 0.5 * k);
        m.m.fade(Math.min(1, k * 3));
      });

      // ---- the seal
      const sealed = id === "seal" ? (s > 3.7 ? 1 : 0) : id === "tamper" ? 1 : id === "flaw" ? 1 - ramp(s, 0, 0.8) : 0;
      const crack = id === "tamper" ? ramp(s, 3.6, 4.1) : id === "flaw" ? 1 : 0;
      const jolt = id === "tamper" && !calm ? during(s, 3.6, 4.4, 0.1) * Math.sin(s * 40) * 0.0016 : 0;
      for (const w of wax) {
        w.m.fade(sealed);
        w.m.shift("second", "red", crack);
        w.g.position.set(w.side * 0.007 * crack + jolt, -0.003 * crack * w.side, 0.004 * crack);
        w.g.rotation.z = -w.side * 0.24 * crack;
      }
      seal.scale.setScalar(1 + (id === "seal" ? 0.5 * during(s, 3.7, 4.5, 0.3) : 0) + 0.45 * during(crack, 0, 1.01) + (id === "tamper" ? 0.35 * ramp(s, 3.6, 4.2) * out : 0));

      // ---- the stamp comes down hard, and leaves
      const lift = id === "seal" ? 1 - ramp(s, 3.2, 3.7) * (1 - ramp(s, 4.2, 5)) : 1;
      const here = id === "seal" ? ramp(s, 0.6, 1.4) * (1 - ramp(s, 5.2, 6)) : 0;
      stamp.visible = here > 0.01;
      stamp.scale.setScalar(Math.max(0.01, here));
      stamp.position.set(0.032 + 0.16 * (1 - here), 0.066 + 0.24 * lift, 0.105 + 0.03 * lift);
      stamp.rotation.x = 1.35 - 0.9 * lift;
      const linked = inStep("seal", 4.8);
      chain.visible = linked > 0.01;
      chain.position.set(0.13, 0.11, 0.1);
      links.forEach((l, i) => l.scale.set(1, i % 2 ? 0.55 : 1, 1).multiplyScalar(Math.max(0.01, pop(s, 4.8 + i * 0.35) * linked)));

      // ---- the guard's sign: a cross for the broken page, a check for the report
      const bad = id === "guard" ? ramp(s, 3.3, 3.6) * (1 - ramp(s, 6.4, 6.7)) : 0;
      const good = id === "guard" ? ramp(s, 6.6, 6.9) * out : 0;
      plate.shift(bad > 0 ? "blue" : "blue", bad > 0 ? "red" : "green", Math.max(bad, good));
      signRim.tone("second");
      cross.fade(bad);
      tick.fade(good);
      sign.rotation.y = id === "guard" ? Math.PI * 2 * (ramp(s, 3.1, 3.8) + ramp(s, 6.4, 7.1)) : 0;
      sign.scale.setScalar(1 + 0.25 * (bad + good));
      const roll = id === "guard" ? ramp(s, 1.2, 3.4) : 0;
      const fall = id === "guard" ? ramp(s, 4.6, 5.6) : 0;
      crumple.visible = id === "guard" && s > 1 && s < 6.6;
      crumple.position.set(mix(-0.35, -0.215, roll) - 0.02 * fall, 0.066 - 0.04 * fall + 0.05 * Math.sin(fall * Math.PI), 0.1 + 0.075 * fall);
      crumple.rotation.set(0, 0, -roll * 4 - fall * 3);
      crumple.scale.setScalar(ramp(s, 1, 1.5) * (1 - ramp(s, 5.8, 6.5)) + 0.001);

      // ---- the crane: present where the AI takes part
      const PERCH: Record<string, [number, number, number]> = {
        problem: [0.22, 0.24, 0.06], cast: [0.05, 0.24, -0.04], guard: [0.24, 0.23, 0.02], airlock: [0.27, 0.23, 0.06], quote: [0.25, 0.3, -0.03],
        seal: [0.27, 0.3, -0.05], tamper: [0.29, 0.31, -0.08], flaw: [0.32, 0.31, -0.08], result: [0.33, 0.29, -0.08], limit: [0.22, 0.24, 0.06],
      };
      const a = PERCH[IDS[(index + last) % IDS.length]];
      const b = PERCH[id];
      const lean = id === "problem" ? during(s, 3.4, 8.4, 1.8) : 0;
      crane.position.set(mix(a[0], b[0], glide) - 0.09 * lean, mix(a[1], b[1], glide) + 0.008 * Math.sin(cycle(23)), mix(a[2], b[2], glide) + 0.03 * lean);
      crane.rotation.set(0.25, 0.35, 0.06 * Math.sin(cycle(17)));
      for (const w of wings) w.w.rotation.x = -w.side * (0.15 + 0.35 * Math.sin(cycle(37)));

      // ---- people
      for (const [i, m] of mates.entries()) {
        m.arm.rotation.z = i === 0 ? -0.9 * during(s, 2.6, 8, 0.5) : 0.1 * Math.sin(cycle(19) + i);
      }
      person.arm.rotation.z = id === "seal" ? -0.9 * during(s, 1.2, 4.6, 0.5) : 0;

      // ---- the airlock door: shut and red while a name is readable
      const open = id === "airlock" ? ramp(s, 7.8, 8.8) : 0;
      door.rotation.y = 1.7 * open;
      doorLeaf.shift("red", "green", ramp(s, 7.2, 7.8));
      doorFold.tone("white");

      // ---- rulebook section
      const fly = id === "quote" ? ramp(s, 1.6, 3.2) : 0;
      const away = id === "quote" ? ramp(s, d - 0.9, d) : 0;
      rule.visible = fly > 0.01 && away < 0.99;
      rule.position.set(mix(0, 0.155, fly) - 0.155 * away, mix(0.14, 0.19, fly) - 0.03 * away, mix(-0.16, 0.1, fly) - 0.26 * away);
      rule.scale.setScalar(Math.max(0.01, mix(0.15, 1.38, fly) * (1 - 0.85 * away)));
      rule.rotation.y = (1 - fly) * 1.4;
      const swap = id === "quote" ? ramp(s, 6, 6.8) : 0;
      ruleText.fade(fly > 0.4 ? 1 : 0);
      quote(swap < 0.5);
      rule.rotation.y += (swap < 0.5 ? swap : swap - 1) * Math.PI;
      const send = id === "quote" ? ramp(s, 8.4, 9.8) : 0;
      slip.visible = id === "quote" && s > 8.2 && s < d - 0.4;
      slip.position.set(mix(0.16, 0.265, send), mix(0.19, 0.08, send) + 0.09 * Math.sin(send * Math.PI), 0.11);
      slip.rotation.z = -send * 0.3;
      slip.scale.setScalar(ramp(s, 8.2, 8.6) * (1 - ramp(s, d - 1, d - 0.4)) + 0.001);

      // ---- cards
      const covered = Math.min(18, Math.max(0, Math.floor((s - 1.6) * 7)));
      const n = id === "flaw" ? (s > 7 ? 19 : covered) : 0;
      grid(n);
      values.fade(id === "flaw" ? 1 : 0);
      tally(id === "result" ? Math.min(14, Math.max(0, Math.floor((s - 1.4) * 4))) : 0);
      score.fade(id === "result" ? 1 : 0);

      // ---- words
      for (const l of [main, second, ...parts]) l.visible = false;
      main.position.set(0, 0.45, 0.02);
      second.position.set(0, 0.39, 0.02);
      if (id === "problem") {
        main.position.set(-0.17, 0.35, 0.09);
        second.position.set(0.24, 0.33, 0.06);
        say(main, "personal data", shown(1.4), "orange", "alert");
        say(second, "AI helper", shown(3.4), "second", "question");
      }
      if (id === "cast") {
        ["input guard", "privacy airlock", "checked quotes", "report seal"].forEach((w, i) => say(parts[i], w, shown(3.2 + i * 0.8), "second", "lock"));
        main.position.set(0, 0.45, 0.02);
        say(main, "my part: security", shown(2.4), "second", "person");
        second.position.set(0.22, 0.165, 0.08);
        say(second, "Team 10", shown(1.2), "second");
        parts[0].position.set(-0.26, 0.24, 0.05);
        parts[1].position.set(-0.2, 0.34, 0.02);
        parts[2].position.set(0.2, 0.34, 0.02);
        parts[3].position.set(0.27, 0.25, 0.05);
      }
      if (id === "guard") {
        main.position.set(-0.24, 0.29, 0.06);
        if (s < 6.4) say(main, "broken input", shown(2.4, 6.4), "red", "cross");
        else say(main, "valid input", shown(6.9), "green", "check");
        second.position.set(0.06, 0.29, 0.06);
        say(second, "rule checks", shown(7.8), "second");
      }
      if (id === "airlock") {
        main.position.set(-0.04, 0.445, 0.07);
        if (s < 7.2) say(main, "names left: blocked", shown(1.2, 7.3), "red", "cross");
        else say(main, "all pseudonyms", shown(7.2), "green", "check");
        second.position.set(0.24, 0.13, 0.1);
        say(second, "to the AI", shown(9), "green", "check");
      }
      if (id === "quote") {
        main.position.set(0.09, 0.43, 0);
        if (s < 6.4) say(main, s < 4 ? "1,219 sections" : "word for word", s < 4 ? shown(1, 4) : shown(4, 6.4), s < 4 ? "second" : "green", s < 4 ? "none" : "check");
        else say(main, "NEEDS_REVIEW", shown(7), "orange", "person");
        second.position.set(0.215, 0.035, 0.16);
        say(second, "a person decides", shown(8.6), "second", "person");
      }
      if (id === "seal") {
        main.position.set(-0.02, 0.4, 0.09);
        say(main, "GENUINE", shown(6.6), "green", "check");
        second.position.set(0.2, 0.19, 0.1);
        say(second, "hash-chained ledger", shown(5.6), "second", "lock");
        parts[0].position.set(0.27, 0.25, 0.03);
        say(parts[0], "approved", shown(1.8, 5), "green", "person");
      }
      if (id === "tamper") {
        main.position.set(-0.09, 0.41, 0.09);
        say(main, "TAMPERED", shown(4.1), "red", "cross");
        second.position.set(0.21, 0.27, 0.07);
        say(second, "NEVER SUBMITTED", shown(8.4), "grey", "question");
        parts[0].position.set(0.13, 0.21, 0.13);
        say(parts[0], "one digit edited", shown(2.4, 7.4), "orange", "alert");
      }
      if (id === "flaw") {
        main.position.set(0.08, 0.375, 0.08);
        if (s < 7) say(main, "1 leaked", shown(4.6, 7), "red", "cross");
        else say(main, "0 of 224 leaked", shown(7.2), "green", "check");
      }
      if (id === "result") {
        main.position.set(0.08, 0.375, 0.08);
        say(main, "167 tests pass", shown(5.8), "green", "check");
        second.position.set(0.08, 0.455, 0.04);
        say(second, "0 false alarms", shown(6.8), "green", "check");
      }
      if (id === "limit") {
        main.position.set(-0.03, 0.43, 0.09);
        say(main, "name not detected", shown(2.2, d - 1.8), "grey", "question");
        second.position.set(0.24, 0.13, 0.1);
        say(second, "synthetic data", shown(4, d - 1.8), "second");
        parts[0].position.set(-0.24, 0.13, 0.13);
        say(parts[0], "no cue word", shown(3.2, d - 1.8), "orange", "alert");
      }
    },
    /** The book opens, then everything on it stands up, one after the other. */
    build(k) {
      for (const h of halves) h.hinge.rotation.z = h.side * (1 - ramp(k, 0, 0.6)) * 1.35;
      for (const u of ups) {
        const v = u.k * ramp(k, 0.3 + u.order * 0.11, 0.66 + u.order * 0.11);
        u.g.visible = v > 0.02;
        u.g.rotation.x = -(1 - v) * 1.55;
      }
      crane.visible = k > 0.75;
    },
  };
}

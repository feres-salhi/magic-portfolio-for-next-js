// Folivora Solutions: a warm architecture model at dusk. Each floor is a drawer that slides out into a small furnished room.
import { Color, CylinderGeometry, Group } from "three";
import { ball, box, clamp01, cyl, during, type HoloScene, type Icon, type Kit, type Label, mix, type Part, pill, pop, ramp, rbox, ring, slab, type Tone, type World } from "../kit";

export const world: World = {
  tones: { blue: 0xe9a65a, second: 0xf6e4c0, orange: 0xff8a1e, red: 0xf2463c, green: 0x55d184, grey: 0xa89886, white: 0xfff0d4 },
  beam: 0xffc477,
  back: [0x34200f, 0x0c0705],
  body: { ambient: 0.22, diffuse: 0.68, rim: 0.28, scan: 0, grain: 0.06 },
  card: { fill: "rgb(40 22 12 / 0.92)", text: "#fff3dd", round: 0.2, line: 3 },
  build: "own",
  cone: [0.34, 0.2, 4],
  dust: 0.45,
  gather: false,
  sway: [0.035, 0.22],
};

const WALNUT = 0x6e3f22;
const OAK = 0xb07a45;
const CREAM = 0xe6d6b6;
const HONEY = 0xffb54a;
const BRASS = 0xd3a75c;
const INK = 0x2c231e;
const LEAF = 0x6f8d4a;
const H = 0.1; // one floor
const BASE = 0.022;
/** where a drawer stands when it is out, and how much larger it is */
const OUT = [0.065, 0.075, 0.14] as const;
const BIG = 1.6;
const TITLES = ["1 · Dependencies", "2 · Delivery process", "3 · Servers", "4 · Clear rules"];
const TMP = new Color();

export default function folivora(kit: Kit): HoloScene {
  const { solid, light, label, lights, root } = kit;
  /** painted like a model, not tinted by state */
  const paint = (list: Part[], hex: number, parent: Group = root, edges = false) => {
    const m = solid(list, "blue", { parent, edges });
    m.material.uniforms.uTone.value.set(hex);
    return m;
  };
  const at = (x: number, y: number, z: number, w: number, h: number, d: number, r = 0.002): Part => ({ g: rbox(w, h, d, r), at: [x, y, z] });
  const group = (parent: Group = root) => {
    const g = new Group();
    parent.add(g);
    return g;
  };

  // ---- the site: a walnut board, a street, trees, a lamp and the low sun
  const site = group();
  const TREES = [[-0.345, -0.1, 1], [-0.295, 0.07, 0.7], [0.34, -0.09, 0.9], [0.3, 0.06, 0.62], [-0.22, -0.15, 0.65]] as const;
  paint([at(0, 0.007, 0, 0.76, 0.014, 0.4, 0.006), ...TREES.map(([x, z, k]) => ({ g: cyl(0.004, 0.05 * k, 0.003, 8), at: [x, 0.014 + 0.025 * k, z] }) as Part)], WALNUT, site);
  paint([at(0, 0.015, 0.155, 0.74, 0.003, 0.055), ...[-0.25, 0.27].map((x) => at(x, 0.015, -0.02, 0.15, 0.003, 0.2))], 0x8d7458, site);
  paint(Array.from({ length: 9 }, (_, i) => at(-0.32 + i * 0.08, 0.0175, 0.155, 0.032, 0.001, 0.005)), CREAM, site);
  paint(TREES.flatMap(([x, z, k]) => [{ g: ball(0.028 * k, 10), at: [x, 0.014 + 0.065 * k, z] } as Part, { g: ball(0.019 * k, 8), at: [x + 0.008 * k, 0.014 + 0.094 * k, z] } as Part]), LEAF, site);
  paint([{ g: cyl(0.0025, 0.09, 0.0025, 8), at: [0.22, 0.059, 0.12] }], INK, site);
  paint([{ g: ball(0.008, 10), at: [0.22, 0.108, 0.12], glow: 1.3 }], HONEY, site);
  const sun = light(new CylinderGeometry(0.095, 0.095, 0.001, 40).rotateX(Math.PI / 2), "blue", "plain", 0.1, site);
  sun.position.set(-0.26, 0.29, -0.23);
  const motes = lights(Math.round(30 * kit.detail), 0.006);

  // ---- little wooden figures
  const peg = (parent: Group, shirt: number, x: number, z: number, seated = false) => {
    const g = group(parent);
    g.position.set(x, 0.008, z);
    const y = seated ? -0.008 : 0;
    paint([{ g: cyl(0.0115, 0.028, 0.0075, 12), at: [0, 0.022 + y, 0] }, ...[-1, 1].map((k) => ({ g: cyl(0.003, seated ? 0.008 : 0.012, 0.003, 6), at: [k * 0.004, 0.005, 0] }) as Part)], shirt, g);
    paint([{ g: ball(0.0092, 12), at: [0, 0.046 + y, 0] }], 0xf0cda4, g);
    const arm = group(g);
    arm.position.set(0.009, 0.032 + y, 0);
    paint([{ g: pill(0.0028, 0.016), at: [0.002, -0.009, 0] }], shirt, arm);
    return Object.assign(g, { arm });
  };

  // ---- four floors, each one a drawer: its own shell, then what happens in it
  // the walnut furniture of each room is part of its frame: one mesh
  const FURNITURE: Part[][] = [
    [at(-0.092, 0.03, -0.02, 0.075, 0.005, 0.038), at(-0.122, 0.018, -0.02, 0.005, 0.02, 0.03), at(-0.062, 0.018, -0.02, 0.005, 0.02, 0.03), ...[0.028, 0.057].map((y) => at(0.062, y, -0.055, 0.15, 0.004, 0.03)), at(-0.012, 0.043, -0.055, 0.004, 0.072, 0.03), at(0.136, 0.043, -0.055, 0.004, 0.072, 0.03)],
    [at(-0.095, 0.03, -0.012, 0.075, 0.005, 0.04), at(-0.125, 0.018, -0.012, 0.005, 0.02, 0.032), at(-0.065, 0.018, -0.012, 0.005, 0.02, 0.032), at(0.142, 0.047, -0.008, 0.012, 0.04, 0.004), at(0.142, 0.07, 0.008, 0.014, 0.008, 0.04), at(0.142, 0.047, 0.026, 0.012, 0.04, 0.004)],
    [],
    [at(-0.11, 0.022, -0.02, 0.006, 0.028, 0.02), at(-0.11, 0.038, -0.02, 0.05, 0.005, 0.034), ...[0.028, 0.058].map((y) => at(-0.012, y, -0.058, 0.07, 0.004, 0.028)), at(-0.048, 0.04, -0.058, 0.004, 0.066, 0.028), at(0.024, 0.04, -0.058, 0.004, 0.066, 0.028), ...[0.052, 0.084, 0.116].map((x) => at(x, 0.016, 0.035, 0.022, 0.004, 0.02))],
  ];
  const floors = [0, 1, 2, 3].map((i) => {
    const wrap = group(); // only build() moves this
    const g = group(wrap);
    paint(
      [
        at(0, 0.004, 0, 0.31, 0.008, 0.155),
        ...[-0.151, 0.151].flatMap((x) => [-0.074, 0.074].map((z) => at(x, H / 2, z, 0.007, H, 0.007))),
        at(0, H - 0.003, 0.074, 0.31, 0.006, 0.007),
        ...[-0.1, 0.1].flatMap((x) => [at(x, 0.064, -0.0705, 0.002, 0.038, 0.001), at(x, 0.064, -0.0705, 0.038, 0.002, 0.001)]),
        ...FURNITURE[i],
      ],
      WALNUT,
      g,
    );
    paint([at(0, H / 2, -0.075, 0.296, H - 0.012, 0.003), ...[-0.151, 0.151].map((x) => at(x, H / 2, -0.04, 0.003, H - 0.012, 0.066))], [CREAM, 0xdcc39a, 0xe9d8c0, 0xd8bd94][i], g);
    paint([at(0, 0.0095, 0.01, 0.29, 0.002, 0.12)], OAK, g);
    // the windows that glow into the dusk, and the lamp
    const windows = paint([...[-0.1, 0.1].map((x) => at(x, 0.064, -0.072, 0.036, 0.036, 0.002)), { g: ball(0.006, 10), at: [0, H - 0.014, 0.02], glow: 0.6 }, { g: cyl(0.0008, 0.012, 0.0008, 5), at: [0, H - 0.006, 0.02] }], HONEY, g);
    const pane = light(box(0.3, H - 0.012, 0.001), "white", "glass", 0.3, g);
    pane.position.set(0, H / 2, 0.076);
    return { wrap, g, windows, pane };
  });
  const roofWrap = group();
  const roof = group(roofWrap);
  paint([at(0, 0.006, 0, 0.33, 0.012, 0.17, 0.004)], WALNUT, roof, true);
  paint([{ g: slab(0.15, (s) => void s.moveTo(-0.15, 0).lineTo(0.15, 0).lineTo(0, 0.034).closePath()), at: [0, 0.012, 0] }], OAK, roof, true);
  paint([at(0.08, 0.036, 0.02, 0.022, 0.032, 0.022)], CREAM, roof);

  // floor 1: the repository on a screen, the dependencies as parcels on a shelf, a lens going over them
  const f1 = floors[0].g;
  const tree = kit.panel(0.074, 300, 190, f1).show("fol-repo", (c) => screen(c, "repository", ["▸ src", "▸ tests", "  package.json", "  lockfile"]));
  tree.position.set(-0.092, 0.058, -0.028);
  const boxes = [0, 1, 2, 3].flatMap((col) =>
    [0, 1].map((row) => {
      const m = paint([at(0, 0, 0, 0.026, 0.022, 0.022, 0.003), { g: box(0.027, 0.004, 0.023), at: [0, 0.003, 0], glow: 0.5 }], CREAM, f1);
      m.position.set(0.012 + col * 0.033, 0.041 + row * 0.029, -0.052);
      return { m, col, row, bad: col === 2 && row === 0, mark: label("", { size: 0.012 }) };
    }),
  );
  const checker = peg(f1, 0xc8553d, 0, -0.005);
  const lens = group(f1);
  paint([{ g: ring(0.017, 0.0025) }, { g: cyl(0.0028, 0.026, 0.0028, 8), at: [-0.018, -0.02, 0], rot: [0, 0, -0.75] }], BRASS, lens);
  light(new CylinderGeometry(0.016, 0.016, 0.001, 24).rotateX(Math.PI / 2), "white", "plain", 0.22, lens);

  // floor 2: code at a desk, then a belt with a new checking station before the hatch
  const f2 = floors[1].g;
  const code = kit.panel(0.074, 300, 190, f2);
  code.position.set(-0.095, 0.058, -0.022);
  const coder = peg(f2, 0x3d6b8c, -0.095, 0.022, true);
  paint([at(0.052, 0.024, 0.008, 0.2, 0.006, 0.034), ...[-0.04, 0.02, 0.08, 0.14].map((x) => ({ g: cyl(0.004, 0.014, 0.004, 8), at: [x, 0.014, 0.008] }) as Part)], INK, f2);
  const station = group(f2);
  paint([at(0, 0.047, -0.016, 0.008, 0.052, 0.006), at(0, 0.047, 0.032, 0.008, 0.052, 0.006), at(0, 0.076, 0.008, 0.014, 0.009, 0.056)], BRASS, station, true);
  const scanner = paint([{ g: box(0.008, 0.003, 0.04), at: [0, 0.069, 0.008], glow: 1.2 }], HONEY, station);
  const builds = [0, 1, 2].map(() => ({ m: paint([at(0, 0, 0, 0.022, 0.02, 0.022, 0.004), { g: box(0.023, 0.003, 0.023), at: [0, 0.002, 0], glow: 0.6 }], CREAM, f2), mark: label("", { size: 0.011 }) }));
  const fitter = peg(f2, 0xc8553d, 0.075, -0.045);

  // floor 3: three server cabinets that get their doors shut and locked
  const f3 = floors[2].g;
  const CAB = [-0.07, 0.01, 0.09];
  paint(CAB.map((x) => at(x, 0.047, -0.042, 0.056, 0.076, 0.036, 0.004)), 0x3a302a, f3, true);
  paint(CAB.flatMap((x) => [0.026, 0.044, 0.062].map((y) => at(x, y, -0.023, 0.044, 0.012, 0.003))), 0x66584c, f3);
  const doors = CAB.map((x) => {
    const hinge = group(f3);
    hinge.position.set(x - 0.028, 0, -0.019);
    paint([at(0.028, 0.083, 0, 0.056, 0.004, 0.003), at(0.028, 0.012, 0, 0.056, 0.004, 0.003), ...[0.002, 0.015, 0.028, 0.041, 0.054].map((bx) => at(bx, 0.047, 0, 0.0025, 0.07, 0.003))], BRASS, hinge);
    return hinge;
  });
  const lamps = lights(9, 0.01);
  const locks = CAB.map(() => label("", { size: 0.017, tone: "green", icon: "lock" }));
  const keeper = peg(f3, 0x4f7a54, -0.11, 0.035);

  // floor 4: a requirement becomes a page (policy), a binder (documentation), a lesson (training)
  const f4 = floors[3].g;
  const page = kit.panel(0.042, 170, 220, f4);
  page.position.set(-0.11, 0.065, -0.026);
  const writer = peg(f4, 0x3d6b8c, -0.072, 0.008);
  [0xc8553d, 0x4f7a54, 0x3d6b8c].forEach((hex, k) => paint([-0.04, -0.028].map((x) => at(x + k * 0.017, 0.043, -0.055, 0.009, 0.026, 0.022)), hex, f4));
  const binder = paint([at(0, 0, 0, 0.012, 0.028, 0.024), { g: box(0.013, 0.008, 0.001), at: [0, 0.004, 0.0125], glow: 0.7 }], HONEY, f4);
  const lesson = kit.panel(0.074, 300, 180, f4);
  lesson.position.set(0.09, 0.066, -0.07);
  const teacher = peg(f4, 0xc8553d, 0.138, -0.035);
  const SEATS = [0.052, 0.084, 0.116];
  paint(SEATS.map((x) => ({ g: ball(0.0092, 12), at: [x, 0.046, 0.035] }) as Part), 0xf0cda4, f4);
  const students = SEATS.map((x, k) => {
    const shirt = [0x4f7a54, 0x3d6b8c, 0xb08a3e][k];
    paint([{ g: cyl(0.0115, 0.028, 0.0075, 12), at: [x, 0.022, 0.035] }], shirt, f4);
    const arm = group(f4);
    arm.position.set(x + 0.009, 0.032, 0.035);
    paint([{ g: pill(0.0028, 0.016), at: [0.002, -0.009, 0] }], shirt, arm);
    return { arm };
  });
  const card = kit.poster("fol-need", 0.052, 260, 180, (c) => screen(c, "requirement", ["━━━━━━━", "━━━━━"]));

  // ---- words
  const name = label("Folivora Solutions", { tone: "white", size: 0.022 });
  const motto = label("", { size: 0.02 });
  const titles = TITLES.map((t) => label(t, { tone: "second", size: 0.022 }));
  const tag = () => label("", { size: 0.018 });
  const tags: Label[][] = [[tag(), tag()], [tag(), tag(), tag()], [tag()], [tag(), tag(), tag()]];
  // somebody carrying light up the house when all floors work together
  const climb = lights(8, 0.022);
  const wraps = [...floors.map((f) => f.wrap), roofWrap];

  return {
    angle: [0.24, 0.27],
    build(k) {
      wraps.forEach((w, i) => {
        const u = ramp(k, i * 0.13, i * 0.13 + 0.46);
        w.position.set(0, i === 4 ? (1 - u) * 0.14 : 0, i === 4 ? 0 : (1 - u) * 0.22);
        w.scale.setScalar(Math.max(0.001, u));
      });
      const u = ramp(k, 0, 0.3);
      site.scale.set(u, Math.max(0.001, u), u);
    },
    update({ step, index, s, d, calm }) {
      const id = step.id;
      const room = index - 1; // the floor whose step this is
      /** how far drawer i is out */
      const out = (i: number) => (i === room && room < 4 ? ramp(s, 0.7, 2.3) : i === index - 2 ? 1 - ramp(s, 0, 1.2) : 0);
      /** the time inside its room, and how much of what happened there is still to be seen */
      const act = (i: number): [s: number, keep: number] => {
        if (i === room) return [s, 1];
        if (id === "together") {
          if (i === 3 && s < 1.3) return [99, 1 - ramp(s, 0, 1.2)];
          return [(s - 1.3) * 1.6, during(s, 1.3, d - 0.3, 0.6)];
        }
        return i === index - 2 ? [99, 1 - ramp(s, 0, 1.2)] : [0, 0];
      };
      const aside = id === "dependencies" ? ramp(s, 0.2, 1.8) : id === "process" || id === "servers" || id === "rules" ? 1 : id === "together" ? 1 - ramp(s, 0, 1.6) : 0;
      const apart = id === "together" ? ramp(s, 1.2, 2.6) * (1 - ramp(s, d - 1.6, d - 0.2)) : 0;
      const home = (i: number) => [mix(0, -0.225, aside), BASE + i * (H + 0.018 * apart), mix(0, -0.07, aside)] as const;

      floors.forEach(({ g, windows, pane }, i) => {
        const o = out(i);
        const h = home(i);
        g.position.set(mix(h[0], OUT[0], o), mix(h[1], OUT[1], o), mix(h[2], OUT[2], o) + 0.05 * Math.sin(Math.PI * o));
        g.scale.setScalar(mix(1, BIG, o));
        // dusk: somebody is still at work on the second floor; all of them when they work together
        const lit = o > 0 ? o : id === "together" ? during(s, 1.6 + i * 0.35, d - 0.4, 0.8) : 0;
        windows.material.uniforms.uGlow.value = mix([0.12, 0.85, 0.3, 0.6][i], 0.9, lit);
        pane.strength(0.3 * (1 - o));
      });
      roof.position.set(...home(4));

      /** a point of floor i in the scene */
      const spot = (l: Label, i: number, x: number, y: number, z: number) => {
        const g = floors[i].g;
        l.position.set(g.position.x + x * g.scale.x, g.position.y + y * g.scale.y, g.position.z + z * g.scale.z);
      };
      const shown = (i: number) => clamp01((out(i) - 0.85) / 0.15);
      const write = (l: Label, text: string, tone: Tone, icon: Icon, k: number) => {
        l.set(text, tone, icon).fade(k);
        l.scale.setScalar(Math.max(0.01, k));
      };
      titles.forEach((t, i) => {
        spot(t, i, 0, H + 0.035, 0.02);
        t.fade(shown(i));
      });
      const tagAt = (i: number, n: number, text: string, x: number, y: number, from: number, tone: Tone = "white", icon: Icon = "none") => {
        const [a] = act(i);
        const l = tags[i][n];
        l.set(text, tone, icon).fade(i === room ? shown(i) * ramp(a, from, from + 0.4) * (1 - ramp(s, d - 0.4, d)) : 0);
        spot(l, i, x, y, 0.09);
      };

      // ---- floor 1
      {
        const [a, keep] = act(0);
        const u = ramp(a, 2.8, 8.2); // the lens travels over the four columns
        const lx = mix(-0.02, 0.111, u * keep);
        lens.position.set(lx, 0.053 + 0.004 * Math.sin(a * 2.4) * keep, -0.022);
        lens.scale.setScalar(mix(0.75, 1, ramp(a, 1.8, 2.8) * keep));
        checker.position.x = lx - 0.025;
        checker.arm.rotation.z = 1.9 * ramp(a, 1.8, 2.8) * keep;
        for (const { m, col, row, bad, mark } of boxes) {
          const t = 2.8 + 5.4 * ((0.012 + col * 0.033 + 0.02) / 0.131);
          const looking = during(a, t - 0.9, t + 0.2, 0.3) * keep;
          const done = ramp(a, t, t + 0.4) * keep;
          const tone: Tone = bad ? "red" : "green";
          m.material.uniforms.uTone.value.set(CREAM).lerp(TMP.set(world.tones.orange), looking).lerp(TMP.set(world.tones[tone]), done);
          m.material.uniforms.uGlow.value = 0.2 * looking;
          mark.set("", tone, bad ? "cross" : "check").fade(done * shown(0));
          spot(mark, 0, 0.012 + col * 0.033, 0.041 + row * 0.029, -0.035);
        }
        tagAt(0, 0, "repository", -0.095, -0.024, 1.2);
        tagAt(0, 1, "dependencies", 0.065, -0.024, 2.4);
      }
      // ---- floor 2
      {
        const [a, keep] = act(1);
        const typing = keep > 0.5 ? Math.min(4, Math.floor(clamp01((a - 1.8) / 3) * 4.99)) : 0;
        code.show(`fol-code-${typing}`, (c) => screen(c, "code", ["if valid(input):", "  save(input)", "else:", "  reject()"].slice(0, typing)));
        coder.arm.rotation.x = -1.3 - 0.18 * Math.sin(a * 13) * during(a, 1.6, 9, 0.4) * keep;
        const fit = ramp(a, 2.4, 3.8) * keep; // the added check is carried onto the belt
        station.position.set(0.052, 0.07 * (1 - fit), -0.075 * (1 - fit));
        fitter.position.set(mix(0.11, 0.052, fit), 0.008, -0.045);
        fitter.arm.rotation.x = -1.7 * during(a, 2, 4.4, 0.5) * keep;
        let scanning = 0;
        builds.forEach(({ m, mark }, n) => {
          const u = clamp01((a - 3.8 - n * 1.5) / 3.4);
          const x = mix(-0.038, 0.142, u);
          m.position.set(x, 0.038, 0.008);
          m.visible = u > 0 && u < 1 && keep > 0.5;
          const inside = m.visible ? clamp01(1 - Math.abs(x - 0.052) / 0.028) : 0;
          scanning = Math.max(scanning, inside);
          const passed = x > 0.062;
          m.material.uniforms.uTone.value.set(passed ? world.tones.green : CREAM).lerp(TMP.set(world.tones.orange), inside);
          mark.set("", "green", "check").fade(passed && m.visible ? shown(1) * ramp(x, 0.062, 0.078) * (1 - ramp(u, 0.92, 1)) : 0);
          spot(mark, 1, x, 0.062, 0.02);
        });
        scanner.material.uniforms.uTone.value.set(HONEY).lerp(TMP.set(world.tones.orange), scanning);
        tagAt(1, 0, "code", -0.095, -0.024, 1.4);
        tagAt(1, 1, "added check", 0.035, -0.024, 3.4, "orange", "eye");
        tagAt(1, 2, "ship", 0.14, 0.105, 5.6, "green", "check");
      }
      // ---- floor 3
      {
        const [a, keep] = act(2);
        const g = floors[2].g;
        doors.forEach((door, n) => {
          const shut = ramp(a, 2.6 + n * 1.9, 3.8 + n * 1.9) * keep;
          door.rotation.y = -1.9 * (1 - shut) * ramp(a, 0.4, 1.4) * keep;
          const locked = pop(a, 3.9 + n * 1.9) * keep;
          locks[n].fade(locked * shown(2));
          locks[n].scale.setScalar(Math.max(0.01, locked));
          spot(locks[n], 2, CAB[n], 0.05, 0.005);
          for (let j = 0; j < 3; j++) {
            const on = calm ? 0.8 : 0.75 + 0.25 * Math.sin(a * (2 + j * 0.5) + n * 2 + j);
            lamps.put(n * 3 + j, g.position.x + (CAB[n] + 0.014) * g.scale.x, g.position.y + (0.026 + j * 0.018) * g.scale.y, g.position.z - 0.019 * g.scale.z, out(2) * on, locked > 0.5 ? "green" : "orange", g.scale.x * 0.7);
          }
        });
        lamps.done();
        const walk = ramp(a, 1.6, 2.6) * 0.04 + ramp(a, 3.9, 4.9) * 0.08 + ramp(a, 5.8, 6.8) * 0.08 + ramp(a, 7.8, 8.8) * 0.02;
        keeper.position.x = -0.11 + walk * keep;
        keeper.arm.rotation.x = -1.6 * keep * (during(a, 2.5, 3.8) + during(a, 4.4, 5.7) + during(a, 6.3, 7.6));
        tagAt(2, 0, "securing the servers", 0.01, -0.024, 2.2, "white", "lock");
      }
      // ---- floor 4
      {
        const [a, keep] = act(3);
        const fly = ramp(a, 2, 3.6);
        const g = floors[3].g;
        card.position.set(g.position.x + (-0.11 - 0.1 * (1 - fly)) * g.scale.x, g.position.y + (0.066 + 0.035 * Math.sin(Math.PI * fly)) * g.scale.y, g.position.z + 0.04 * (1 - fly) * g.scale.z);
        card.fade(shown(3) * during(a, 1.8, 3.9, 0.3) * keep);
        const lines = keep > 0.5 ? Math.min(4, Math.floor(clamp01((a - 3.6) / 1.8) * 4.99)) : 0;
        page.show(`fol-page-${lines}`, (c) => screen(c, "policy", ["━━━━━━", "━━━━", "━━━━━", "━━━"].slice(0, lines)));
        writer.arm.rotation.x = -1.3 - 0.2 * Math.sin(a * 11) * during(a, 3.6, 5.6) * keep;
        const file = ramp(a, 5.4, 6.8) * keep;
        binder.position.set(mix(-0.095, 0.012, file), 0.074 + 0.012 * Math.sin(Math.PI * file), mix(-0.02, -0.055, file));
        binder.fade(ramp(a, 5.2, 5.6) * keep);
        const points = keep > 0.5 ? Math.min(3, Math.floor(clamp01((a - 7) / 2) * 3.99)) : 0;
        lesson.show(`fol-board-${points}`, (c) => screen(c, "training", Array.from({ length: points }, () => "✓ ━━━━━")));
        teacher.arm.rotation.z = 2.1 * during(a, 6.8, 11, 0.6) * keep;
        students.forEach((p, k) => {
          p.arm.rotation.z = 2.6 * during(a, 8.6 + k * 0.35, 10.8, 0.5) * keep;
        });
        tagAt(3, 0, "policy", -0.12, -0.024, 3.2);
        tagAt(3, 1, "documentation", -0.002, -0.024, 5.8);
        tagAt(3, 2, "training", 0.118, -0.024, 7);
      }

      // ---- the words around the building
      write(name, "Folivora Solutions", "white", "none", id === "house" ? pop(s, 0.9) * (1 - ramp(s, d - 0.6, d)) : 0);
      name.position.set(0, 0.518, 0.02);
      const [text, icon, k]: [string, Icon, number] =
        id === "house" ? ["Darmstadt, hybrid", "none", during(s, 2.6, d - 0.1)] : id === "together" ? ["followed every day", "check", during(s, 2.8, d - 0.5)] : id === "back" ? ["shipped securely", "check", during(s, 1.2, d - 0.8)] : ["", "none", 0];
      write(motto, text, id === "house" ? "second" : "green", icon, k);
      motto.position.set(0.275, 0.25, 0.03);

      for (let i = 0; i < climb.count; i++) {
        const u = ((((s - 2) * 0.16 + i / 8) % 1) + 1) % 1;
        const a = id === "together" ? during(s, 2.4, d - 1, 0.8) * Math.sin(Math.PI * u) : 0;
        climb.put(i, 0.165 * (i % 2 ? 1 : -1), BASE + u * 0.45, 0.09, a, i % 2 ? "white" : "orange");
      }
      climb.done();
      // dust in the evening light; at rest at both ends of every step, so the loop has no jump
      const move = ramp(s, 0, 1.5) * (1 - ramp(s, d - 1.5, d));
      for (let i = 0; i < motes.count; i++) {
        const k = ((i * 0.618) % 1) * Math.PI * 2;
        motes.put(i, -0.34 + ((i * 0.377) % 1) * 0.68, 0.05 + ((i * 0.737) % 1) * 0.42 + 0.012 * Math.sin(s * 0.8 + k) * move, -0.17 + ((i * 0.529) % 1) * 0.08, 0.35, "white");
      }
      motes.done();
    },
  };
}

/** A little screen, page or board: a heading and a few lines. */
function screen(c: CanvasRenderingContext2D, head: string, rows: string[]) {
  const { width: w, height: h } = c.canvas;
  c.fillStyle = "#fbf1dc";
  c.fillRect(0, 0, w, h);
  c.fillStyle = "#6e3f22";
  c.fillRect(0, 0, w, h * 0.22);
  c.textBaseline = "middle";
  c.fillStyle = "#fff3dd";
  c.font = `700 ${h * 0.14}px "Archivo", Arial, sans-serif`;
  c.fillText(head, w * 0.07, h * 0.115, w * 0.88);
  c.fillStyle = "#3a2113";
  c.font = `600 ${h * 0.115}px "B612 Mono", Consolas, monospace`;
  rows.forEach((r, i) => c.fillText(r, w * 0.07, h * (0.36 + i * 0.17), w * 0.88));
}

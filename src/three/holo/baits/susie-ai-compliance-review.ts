// A sealed report on a little stand. Its names keep turning into paper masks.
import { Path } from "three";
import { box, clamp01, cyl, ramp, rbox, slab } from "../kit";
import type { Bait, Paint } from "../toy";

const PAPER = 0xf4ead2;
const WINE = 0x8a1a36;
const INK = 0x3a2b24;
const WAX = 0xd0241c;

const mask = () =>
  slab(0.006, (s) => {
    s.moveTo(-0.042, 0.009).quadraticCurveTo(-0.02, 0.02, 0, 0.01).quadraticCurveTo(0.02, 0.02, 0.042, 0.009);
    s.quadraticCurveTo(0.032, -0.018, 0.011, -0.014).quadraticCurveTo(0, -0.002, -0.011, -0.014).quadraticCurveTo(-0.032, -0.018, -0.042, 0.009);
    for (const x of [-0.019, 0.019]) {
      const eye = new Path();
      eye.absellipse(x, 0.001, 0.008, 0.0048, 0, Math.PI * 2, true, x * 6);
      s.holes.push(eye);
    }
  });

export const susie: Bait = (toy) => {
  toy.beam(0xe9dcc0);
  // the stand: a burgundy folder foot
  toy.solid([
    { g: rbox(0.16, 0.014, 0.075, 0.004), at: [0, 0.007, 0], c: WINE },
    { g: rbox(0.15, 0.01, 0.016, 0.003), at: [0, 0.019, 0.022], c: WINE },
  ]);
  const page = toy.group();
  page.position.set(0, 0.014, -0.004);
  page.rotation.x = -0.09;
  toy.solid(
    [
      { g: slab(0.008, (s) => void s.moveTo(-0.064, 0).lineTo(0.064, 0).lineTo(0.064, 0.15).lineTo(0.036, 0.178).lineTo(-0.064, 0.178).closePath()), c: PAPER },
      { g: slab(0.01, (s) => void s.moveTo(0.036, 0.178).lineTo(0.064, 0.15).lineTo(0.034, 0.148).closePath()), c: 0xc9b792 },
      { g: box(0.078, 0.014, 0.002), at: [-0.016, 0.155, 0.005], c: WINE },
      { g: box(0.064, 0.007, 0.002), at: [-0.022, 0.037, 0.005], c: INK },
      { g: box(0.05, 0.007, 0.002), at: [-0.029, 0.02, 0.005], c: INK },
    ],
    page,
  );
  // two names: written, or behind a mask
  const rows = [0.117, 0.078].map((y, i) => {
    const name = toy.group(page);
    name.position.set(-0.004, y, 0.006);
    toy.solid([{ g: box(0.038, 0.012, 0.002), at: [-0.028, 0, 0], c: INK }, { g: box(0.054, 0.012, 0.002), at: [0.024, 0, 0], c: INK }], name);
    const face = toy.group(page);
    face.position.set(-0.002, y, 0.011);
    toy.solid([{ g: mask(), c: WINE }, { g: box(0.003, 0.02, 0.003), at: [0, 0.002, 0.003], c: 0xb0405c }], face);
    return { name, face, i };
  });
  // the wax seal with two ribbons
  const seal = toy.group(page);
  seal.position.set(0.04, 0.038, 0.01);
  toy.solid(
    [
      ...[-1, 1].map((k) => ({ g: slab(0.003, (s) => void s.moveTo(-0.008, 0).lineTo(0.008, 0).lineTo(0.008, -0.052).lineTo(0, -0.042).lineTo(-0.008, -0.052).closePath()), at: [k * 0.008, -0.004, -0.001], rot: [0, 0, k * 0.34], c: WINE }) as Paint),
      { g: cyl(0.025, 0.007, 0.025, 12), at: [0, 0, 0.002], rot: [Math.PI / 2, 0, 0], c: WAX },
      { g: cyl(0.015, 0.006, 0.014, 6), at: [0, 0, 0.007], rot: [Math.PI / 2, 0, 0], c: 0xf0584a },
      { g: box(0.01, 0.01, 0.003), at: [0, 0, 0.011], rot: [0, 0, Math.PI / 4], c: WAX },
    ],
    seal,
  );

  return ({ t, turn, s, hover, lit }) => {
    const awake = Math.max(turn, hover);
    const clock = hover ? t : s;
    for (const { name, face, i } of rows) {
      // masked for two seconds of every 3.6, one name after the other; at rest the first stays masked
      const beat = (((clock - 0.4 - i * 0.45) % 3.6) + 3.6) % 3.6;
      const k = awake > 0 ? clamp01(ramp(beat, 0, 0.5) * (1 - ramp(beat, 2.2, 2.7))) * awake : 0;
      const m = i === 0 ? Math.max(k, 1 - awake) : k;
      face.visible = m > 0.02;
      face.rotation.x = -(1 - m) * 1.7;
      face.scale.setScalar(0.4 + 0.6 * m);
      name.visible = m < 0.9;
      name.scale.x = 1 - 0.6 * m;
    }
    page.rotation.z = 0.025 * Math.sin(clock * 2) * awake;
    seal.scale.setScalar(1 + 0.12 * awake * Math.max(0, Math.sin(clock * 3.2)) + 0.05 * lit);
  };
};

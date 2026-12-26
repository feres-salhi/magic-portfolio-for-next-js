// A small receiver antenna with a tiny plane circling it. Now and then a see-through second plane flickers in.
import { ball, box, clamp01, cyl, rbox, ring } from "../kit";
import type { Bait, Paint } from "../toy";

const BODY = 0x1c2630;
const METAL = 0xd9e2ea;
const GREEN = 0x2ee676;
const PLANE = 0xf4f7fa;
const RED = 0xff6a2b;

/** a tiny airliner, nose towards +x */
const plane = (hull: number, trim: number): Paint[] => [
  { g: cyl(0.0085, 0.044, 0.0085, 10), rot: [0, 0, -Math.PI / 2], c: hull },
  { g: cyl(0.0085, 0.014, 0.001, 10), at: [0.029, 0, 0], rot: [0, 0, -Math.PI / 2], c: trim },
  ...[-1, 1].flatMap((k): Paint[] => [
    { g: box(0.016, 0.003, 0.05), at: [-0.002, 0, k * 0.025], rot: [0, k * -0.4, 0], c: hull },
    { g: box(0.009, 0.003, 0.018), at: [-0.022, 0, k * 0.01], rot: [0, k * -0.45, 0], c: trim },
  ]),
  { g: box(0.012, 0.018, 0.003), at: [-0.023, 0.01, 0], rot: [0, 0, 0.5], c: trim },
];

export const adsb: Bait = (toy) => {
  toy.beam(0x35e87a);
  toy.solid([
    // the dongle box with its stripe
    { g: rbox(0.098, 0.03, 0.06, 0.007), at: [0, 0.015, 0], c: BODY },
    { g: box(0.099, 0.006, 0.061), at: [0, 0.022, 0], c: GREEN, glow: 0.25 },
    // the mast with four radials and its whip
    { g: cyl(0.0055, 0.098, 0.0045, 10), at: [0, 0.078, 0], c: METAL },
    { g: cyl(0.011, 0.012, 0.011, 12), at: [0, 0.126, 0], c: BODY },
    { g: cyl(0.0028, 0.048, 0.0022, 8), at: [0, 0.155, 0], c: METAL },
    { g: ball(0.0065, 12), at: [0, 0.18, 0], c: RED, glow: 0.5 },
    ...[0, 1, 2, 3].map((i): Paint => {
      const a = i * 1.5708 + 0.7854;
      return { g: cyl(0.0028, 0.05, 0.0028, 8), at: [Math.cos(a) * 0.02, 0.112, Math.sin(a) * 0.02], rot: [Math.sin(a) * 1.05, 0, -Math.cos(a) * 1.05], c: METAL };
    }),
  ]);
  const led = toy.solid([{ g: ball(0.0045, 10), at: [0.033, 0.01, 0.031], c: GREEN, glow: 1 }]);
  const waves = [0, 1].map(() => {
    const g = toy.group();
    g.position.y = 0.18;
    toy.solid([{ g: ring(0.016, 0.0016), c: GREEN, glow: 0.9 }], g);
    return g;
  });
  const real = toy.group();
  toy.solid(plane(PLANE, RED), real);
  const ghost = toy.group();
  toy.glass(plane(0x9fffc4, 0x9fffc4), ghost);
  // drawn twice, so that the see-through plane reads against a light wall
  toy.glass(plane(0x35e87a, 0x35e87a), ghost);

  const fly = (o: typeof real, a: number, y: number) => {
    o.position.set(Math.cos(a) * 0.07, y + 0.006 * Math.sin(a * 2), Math.sin(a) * 0.05);
    // banked towards the visitor, so that the wings show and it reads as a plane
    o.rotation.set(0.75, Math.atan2(-Math.cos(a) * 0.05, -Math.sin(a) * 0.066), 0);
  };
  let angle = 0.9;
  let last = 0;
  return ({ t, turn, s, hover }) => {
    const awake = Math.max(turn, hover);
    angle += Math.max(0, Math.min(0.1, t - last)) * (0.15 + 2.2 * awake);
    last = t;
    fly(real, angle, 0.093);
    real.scale.setScalar(1.15 + 0.1 * hover);
    // two short flickers, well under three a second
    const beat = (hover ? t : s) % 2.6;
    const show = awake > 0.5 && ((beat > 0.9 && beat < 1.2) || (beat > 1.45 && beat < 2.3));
    ghost.visible = show;
    fly(ghost, angle + Math.PI, 0.145);
    ghost.scale.setScalar(1.2);
    waves.forEach((w, i) => {
      const k = ((((hover ? t : s) * 0.8 + i * 0.5) % 1) + 1) % 1;
      w.visible = awake > 0.05 && k < 0.85;
      w.scale.setScalar(clamp01(0.4 + k * 2.2) * awake + 0.01);
    });
    led.glow.value = awake * (0.5 + 0.5 * Math.sin(t * 5));
  };
};

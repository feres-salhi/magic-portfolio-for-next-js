// A round violet robot head with a big mouth, a locked box in its chest, and a bubble that is about to say something.
import { ball, box, cyl, pill, rbox, ring } from "../kit";
import type { Bait, Paint } from "../toy";

const VIOLET = 0x8b5cf6;
const LIGHT = 0xc4a5ff;
const DARK = 0x1a0d2e;
const PINK = 0xff5fd2;
const GOLD = 0xffc14d;

export const jailbreak: Bait = (toy) => {
  toy.beam(0xc08bff);
  const root = toy.group();
  root.position.x = -0.024;
  toy.solid(
    [
      { g: rbox(0.098, 0.062, 0.062, 0.022), at: [0, 0.034, 0], c: VIOLET },
      // the box in the chest, shut
      { g: rbox(0.046, 0.038, 0.012, 0.005), at: [0, 0.031, 0.031], c: DARK },
      { g: rbox(0.026, 0.02, 0.008, 0.004), at: [0, 0.026, 0.038], c: GOLD, glow: 0.35 },
      { g: ring(0.0085, 0.0026, Math.PI), at: [0, 0.036, 0.039], c: GOLD, glow: 0.35 },
      { g: cyl(0.014, 0.012), at: [0, 0.066, 0], c: DARK },
    ],
    root,
  );
  const head = toy.group(root);
  head.position.y = 0.117;
  toy.solid(
    [
      { g: ball(0.052, 28), c: VIOLET },
      { g: ball(0.012), at: [-0.052, 0, 0], c: PINK },
      { g: ball(0.012), at: [0.052, 0, 0], c: PINK },
      { g: cyl(0.002, 0.02, 0.002, 8), at: [0, 0.06, 0], c: LIGHT },
      { g: ball(0.007, 12), at: [0, 0.072, 0], c: PINK, glow: 1.1 },
    ],
    head,
  );
  const eyes = toy.solid(
    [-1, 1].flatMap((x): Paint[] => [
      { g: ball(0.0135), at: [x * 0.02, 0.012, 0.042], c: 0xffffff, glow: 0.45 },
      { g: ball(0.0065), at: [x * 0.02, 0.012, 0.0545], c: DARK },
    ]),
    head,
  );
  const mouth = toy.group(head);
  mouth.position.set(0, -0.019, 0.046);
  toy.solid([{ g: pill(0.011, 0.024), rot: [0, 0, Math.PI / 2], c: DARK }, { g: box(0.022, 0.0042, 0.004), at: [0, -0.004, 0.011], c: PINK, glow: 0.8 }], mouth);

  const bubble = toy.group(root);
  bubble.position.set(0.087, 0.163, 0.02);
  toy.solid([{ g: rbox(0.076, 0.047, 0.014, 0.022), c: 0xf4efff, glow: 0.25 }, { g: cyl(0.01, 0.028, 0.0004, 3), at: [-0.029, -0.026, 0], rot: [0, 0, 2.35], c: 0xf4efff, glow: 0.25 }], bubble);
  const dots = [-1, 0, 1].map((i) => {
    const d = toy.solid([{ g: ball(0.0068, 10), c: DARK }], bubble);
    d.position.set(i * 0.019, 0, 0.0085);
    return d;
  });
  const lock = toy.solid([{ g: rbox(0.022, 0.017, 0.006, 0.003), at: [0, -0.004, 0], c: PINK, glow: 0.5 }, { g: ring(0.0072, 0.0024, Math.PI), at: [0, 0.004, 0], c: PINK, glow: 0.5 }], bubble);
  lock.position.z = 0.0085;

  return ({ t, turn, s, hover, yaw, pitch }) => {
    const awake = Math.max(turn, hover);
    const beat = (hover ? t : s) % 3.2;
    // three dots, one after the other, then the lock: "I have a secret"
    const locked = awake > 0.05 && beat > 1.8;
    dots.forEach((d, i) => {
      // typing: they appear one by one while it is its turn
      d.visible = !locked && (awake < 0.5 || beat > i * 0.45);
      d.position.y = awake * Math.max(0, Math.sin((beat - i * 0.22) * 6)) * 0.01;
    });
    lock.visible = locked;
    bubble.scale.setScalar(0.92 + 0.08 * awake);
    bubble.rotation.z = 0.04 * Math.sin(t * 2.4) * awake;
    head.rotation.set(-pitch * 0.5, yaw * 0.6, 0.05 * Math.sin(t * 1.3) * awake);
    mouth.scale.y = 1 + awake * 0.55 * Math.abs(Math.sin(t * 7)) * (beat < 1.8 ? 1 : 0);
    eyes.scale.y = 1 - 0.85 * (t % 4.7 > 4.55 ? 1 : 0);
  };
};

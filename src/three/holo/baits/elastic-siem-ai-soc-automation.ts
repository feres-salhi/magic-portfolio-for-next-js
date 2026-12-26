// A miniature server with a small rotating warning light. An envelope slides halfway out of its side.
import { ball, box, cyl, rbox } from "../kit";
import type { Bait, Paint } from "../toy";

const CASE = 0x2a333b;
const FACE = 0x11171c;
const CYAN = 0x35cfe0;
const AMBER = 0xffb52e;
const PAPER = 0xfff1d0;

export const soc: Bait = (toy) => {
  toy.solid([
    { g: rbox(0.11, 0.008, 0.085, 0.003), at: [-0.02, 0.004, 0], c: 0x6a747c },
    { g: rbox(0.1, 0.13, 0.075, 0.008), at: [-0.02, 0.074, 0], c: CASE },
    ...[0.035, 0.074, 0.113].flatMap((y) => [
      { g: rbox(0.084, 0.03, 0.004, 0.002), at: [-0.02, y, 0.038], c: FACE },
      { g: box(0.042, 0.006, 0.002), at: [-0.034, y, 0.041], c: CYAN, glow: 0.8 },
      { g: ball(0.0045, 8), at: [0.01, y, 0.04], c: y > 0.1 ? AMBER : CYAN, glow: 1.2 },
    ] as Paint[]),
    { g: cyl(0.022, 0.012), at: [-0.02, 0.145, 0], c: FACE },
  ]);
  // the warning light: a clear dome, and inside it a reflector that turns
  toy.glass([{ g: ball(0.022, 16), at: [-0.02, 0.165, 0], c: AMBER }]);
  const rotor = toy.group();
  rotor.position.set(-0.02, 0.164, 0);
  const lamp = toy.solid(
    [
      { g: rbox(0.026, 0.018, 0.01, 0.004), c: AMBER, glow: 0.9 },
      { g: box(0.004, 0.022, 0.018), at: [0, 0, -0.008], c: FACE },
    ],
    rotor,
  );
  const mail = toy.group();
  toy.solid(
    [
      { g: rbox(0.075, 0.052, 0.006, 0.002), c: PAPER },
      { g: box(0.048, 0.0035, 0.001), at: [-0.017, 0.008, 0.004], rot: [0, 0, -0.55], c: 0x8a6a22 },
      { g: box(0.048, 0.0035, 0.001), at: [0.017, 0.008, 0.004], rot: [0, 0, 0.55], c: 0x8a6a22 },
      { g: cyl(0.009, 0.003), at: [0, -0.002, 0.005], rot: [Math.PI / 2, 0, 0], c: 0xff3048, glow: 0.5 },
    ],
    mail,
  );
  toy.beam(0xffb52e);

  return ({ t, turn, s, hover }) => {
    const awake = Math.max(turn, hover);
    rotor.rotation.y = 0.5 + (awake > 0 ? t * 5 : 0);
    lamp.glow.value = awake * 0.6;
    // out halfway, a moment, and back
    const beat = (hover ? t : s) % 3.2;
    const out = hover ? 1 : Math.min(1, beat / 0.6) * (beat > 2.6 ? 1 - (beat - 2.6) / 0.6 : 1) * turn;
    mail.position.set(0.012 + 0.048 * out, 0.06, 0.041);
    mail.rotation.z = -0.12 * out;
  };
};

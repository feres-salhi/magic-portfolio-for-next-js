// A dark folder. A small robot hand creeps out of it toward an orange key, and snatches itself back when someone comes near.
import { ball, box, clamp01, cyl, rbox, ring } from "../kit";
import type { Bait } from "../toy";

const SHELL = 0x2a2d31;
const EDGE = 0x565b62;
const PAPER = 0xeef0f2;
const ORANGE = 0xff6a00;

export const permission: Bait = (toy) => {
  toy.beam(0xc9ccd0);
  // the folder stands on the left
  toy.solid([
    { g: rbox(0.11, 0.128, 0.01, 0.004), at: [-0.038, 0.064, -0.032], c: SHELL },
    { g: rbox(0.044, 0.018, 0.01, 0.004), at: [-0.07, 0.133, -0.032], c: SHELL },
    { g: rbox(0.092, 0.11, 0.004, 0.002), at: [-0.038, 0.068, -0.018], rot: [0, 0, -0.04], c: PAPER },
    { g: box(0.06, 0.006, 0.001), at: [-0.042, 0.104, -0.0145], c: EDGE },
    { g: box(0.046, 0.006, 0.001), at: [-0.049, 0.088, -0.0145], c: EDGE },
    { g: rbox(0.114, 0.078, 0.01, 0.004), at: [-0.038, 0.04, 0.012], rot: [0.14, 0, 0], c: EDGE },
    { g: rbox(0.04, 0.012, 0.003, 0.001), at: [-0.05, 0.042, 0.02], rot: [0.14, 0, 0], c: PAPER },
  ]);
  // the key stands on its little block
  toy.solid([{ g: rbox(0.038, 0.014, 0.038, 0.004), at: [0.074, 0.007, 0.02], c: PAPER }]);
  const key = toy.group();
  key.position.set(0.074, 0.05, 0.02);
  const keyMesh = toy.solid(
    [
      { g: ring(0.017, 0.0058), at: [0, 0.024, 0], c: ORANGE, glow: 0.35 },
      { g: cyl(0.0052, 0.044, 0.0052, 10), at: [0, -0.012, 0], c: ORANGE, glow: 0.35 },
      { g: box(0.014, 0.0065, 0.007), at: [0.01, -0.029, 0], c: ORANGE, glow: 0.35 },
      { g: box(0.011, 0.0065, 0.007), at: [0.009, -0.015, 0], c: ORANGE, glow: 0.35 },
    ],
    key,
  );
  // the arm: it slides out from behind the front cover
  const arm = toy.group();
  arm.position.set(-0.03, 0.09, 0.016);
  toy.solid([{ g: cyl(0.0085, 0.05, 0.0085, 12), at: [-0.025, 0, 0], rot: [0, 0, Math.PI / 2], c: PAPER }, { g: ball(0.0095, 14), c: EDGE }], arm);
  const hand = toy.group(arm);
  toy.solid([{ g: rbox(0.02, 0.024, 0.02, 0.007), at: [0.012, 0, 0], c: PAPER }], hand);
  const fingers = [-1, 1].map((d) => {
    const f = toy.group(hand);
    f.position.set(0.021, d * 0.009, 0);
    toy.solid([{ g: rbox(0.024, 0.0062, 0.012, 0.003), at: [0.01, 0, 0], c: PAPER }, { g: rbox(0.007, 0.011, 0.012, 0.002), at: [0.02, -d * 0.004, 0], c: SHELL }], f);
    return f;
  });

  let reach = 0.25;
  return ({ t, turn, s, hover, yaw }) => {
    const near = hover > 0.05 || (yaw !== 0 && Math.abs(yaw) < 0.28);
    const creep = near ? 0 : turn * clamp01((s - 0.2) / 2.6);
    reach += ((near ? -0.1 : 0.12 + 0.88 * creep) - reach) * (near ? 0.28 : 0.07);
    arm.position.x = -0.036 + 0.05 * reach;
    arm.position.y = 0.092 - 0.012 * clamp01(reach);
    arm.rotation.z = -0.12 * clamp01(reach);
    const open = 0.2 + 0.35 * clamp01(reach) + (turn > 0 ? 0.08 * Math.sin(t * 6) : 0);
    fingers[0].rotation.z = -open;
    fingers[1].rotation.z = open;
    keyMesh.glow.value = 0.5 * Math.max(0, Math.sin(t * 2.2)) * Math.max(turn, hover);
    key.rotation.y = 0.35 * Math.sin(t * 1.1) * Math.max(turn, hover);
  };
};

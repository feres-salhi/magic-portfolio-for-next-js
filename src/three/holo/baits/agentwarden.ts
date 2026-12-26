// A small robot locked in a glass cube. It knocks, looks at the visitor and follows the pointer.
import { ball, box, clamp01, cyl, during, pill, rbox, ring } from "../kit";
import type { Bait, Paint } from "../toy";

const WHITE = 0xe9edf2;
const DARK = 0x10151d;
const METAL = 0x2b323d;
const EYE = 0x58dcff;
const S = 0.094; // half the cube

export const agentwarden: Bait = (toy) => {
  const bar = (at: [number, number, number], size: [number, number, number]): Paint => ({ g: rbox(...size, 0.0016), at, c: METAL });
  const side = [-1, 1];
  toy.solid([
    { g: rbox(0.196, 0.012, 0.196, 0.004), at: [0, 0.006, 0], c: METAL },
    { g: rbox(0.196, 0.008, 0.196, 0.003), at: [0, 0.196, 0], c: METAL },
    ...side.flatMap((x) => side.map((z) => bar([x * S, 0.1, z * S], [0.007, 0.19, 0.007]))),
    // the lock on the front edge
    { g: rbox(0.03, 0.026, 0.01, 0.004), at: [0, 0.018, S + 0.004], c: 0xff6a2b },
    { g: ring(0.0085, 0.0024, Math.PI), at: [0, 0.03, S + 0.004], c: 0xb9c2cd },
  ]);
  // an open lid would look like a way out: the top is glass inside a frame
  toy.glass([
    ...side.map((z) => ({ g: box(0.182, 0.18, 0.001), at: [0, 0.102, z * S], c: 0x9fd8ff }) as Paint),
    ...side.map((x) => ({ g: box(0.001, 0.18, 0.182), at: [x * S, 0.102, 0], c: 0x9fd8ff }) as Paint),
  ]);

  const robot = toy.group();
  robot.position.y = 0.012;
  const body = toy.solid(
    [
      { g: rbox(0.07, 0.056, 0.05, 0.018), at: [0, 0.042, 0], c: WHITE },
      { g: cyl(0.026, 0.014, 0.032), at: [0, 0.008, 0], c: DARK },
      { g: cyl(0.01, 0.014), at: [0, 0.074, 0], c: DARK },
      { g: rbox(0.028, 0.012, 0.004, 0.002), at: [0, 0.046, 0.025], c: EYE, glow: 0.7 },
    ],
    robot,
  );
  const head = toy.group(robot);
  head.position.y = 0.11;
  toy.solid(
    [
      { g: rbox(0.092, 0.066, 0.064, 0.024), c: WHITE },
      { g: rbox(0.074, 0.042, 0.01, 0.005), at: [0, -0.001, 0.0285], c: DARK },
      { g: cyl(0.012, 0.01), at: [-0.048, 0, 0], rot: [0, 0, Math.PI / 2], c: METAL },
      { g: cyl(0.012, 0.01), at: [0.048, 0, 0], rot: [0, 0, Math.PI / 2], c: METAL },
      { g: cyl(0.0018, 0.016, 0.0018, 8), at: [0, 0.038, 0], c: METAL },
      { g: ball(0.005, 12), at: [0, 0.047, 0], c: 0xff6a2b, glow: 1.1 },
    ],
    head,
  );
  const eyes = toy.solid(side.map((x) => ({ g: pill(0.0068, 0.0085), at: [x * 0.018, 0, 0.0335], c: EYE, glow: 1.3 }) as Paint), head);
  const arms = side.map((x) => {
    const a = toy.group(robot);
    a.position.set(x * 0.045, 0.06, 0.004);
    toy.solid([{ g: pill(0.0075, 0.028), at: [0, -0.02, 0], c: WHITE }, { g: ball(0.011, 14), at: [0, -0.042, 0], c: DARK }], a);
    return a;
  });

  let yaw = 0;
  let pitch = 0;
  return ({ t, turn, s, hover, yaw: toYaw, pitch: toPitch }) => {
    const awake = Math.max(turn, hover);
    // glances around until the pointer gives it something to look at
    const idle = 0.25 * Math.sin(t * 0.7) * turn;
    yaw += (toYaw * (0.35 + 0.65 * awake) + idle - yaw) * 0.14;
    pitch += (toPitch * (0.35 + 0.65 * awake) - pitch) * 0.14;
    head.rotation.set(-pitch, yaw, 0);
    robot.rotation.y = yaw * 0.35;
    robot.position.z = 0.022 * awake;
    // three knocks, a pause, three knocks
    const beat = (hover ? t : s) % 2.4;
    const knock = beat < 1.05 ? Math.max(0, Math.sin((beat / 0.35) * Math.PI * 2)) : 0;
    const raise = clamp01(awake * 1.4);
    arms[1].rotation.x = -raise * (1.75 + 0.42 * knock);
    arms[1].rotation.z = 0.1 - 0.1 * raise;
    arms[0].rotation.x = -hover * 1.75;
    arms[0].rotation.z = -0.1;
    body.scale.y = 1 + 0.012 * Math.sin(t * 2.1) * awake;
    eyes.scale.y = 1 - 0.9 * during(t % 4.3, 3.9, 4.12, 0.09);
    eyes.glow.value = 0.5 * hover;
  };
};

// A small smart thermostat on its foot. One part of it glows red, and the 24 hours around it run down.
import { ball, box, cyl, rbox, ring } from "../kit";
import type { Bait, Paint } from "../toy";

const WHITE = 0xf1f3f7;
const DARK = 0x0b1a3c;
const BLUE = 0x1d3f86;
const GOLD = 0xf2c65a;
const RED = 0xff3d4a;
const CY = 0.1;
const HOURS = 12; // one segment is two hours

export const cra: Bait = (toy) => {
  toy.solid([
    { g: rbox(0.11, 0.012, 0.07, 0.004), at: [0, 0.006, 0], c: BLUE },
    { g: cyl(0.008, 0.03), at: [0, 0.022, -0.012], c: WHITE },
    { g: ring(0.09, 0.0018), at: [0, CY, -0.014], c: DARK },
    // the thermostat
    { g: rbox(0.11, 0.11, 0.032, 0.022), at: [0, CY, 0], c: WHITE },
    { g: cyl(0.04, 0.006), at: [0, CY, 0.017], rot: [Math.PI / 2, 0, 0], c: DARK },
    { g: ring(0.041, 0.0035), at: [0, CY, 0.019], c: GOLD },
    { g: box(0.02, 0.005, 0.002), at: [-0.009, CY, 0.021], c: WHITE, glow: 0.6 },
    { g: ball(0.0032, 8), at: [0.008, CY + 0.006, 0.021], c: WHITE, glow: 0.6 },
    { g: box(0.012, 0.005, 0.002), at: [0.009, CY - 0.008, 0.021], c: WHITE, glow: 0.6 },
  ]);
  // the part that is under attack: a chip in the corner, standing proud of the case
  const chip = toy.solid([
    { g: rbox(0.03, 0.026, 0.01, 0.003), at: [0.038, CY - 0.038, 0.022], c: RED, glow: 0.8 },
    ...[-0.008, 0.008].flatMap((x) => [-1, 1].map((s) => ({ g: box(0.005, 0.008, 0.004), at: [0.038 + x, CY - 0.038 + s * 0.016, 0.02], c: GOLD }) as Paint)),
  ]);
  const segments = Array.from({ length: HOURS }, (_, i) => {
    const a = ((i + 0.5) / HOURS) * Math.PI * 2;
    return toy.solid([{ g: rbox(0.036, 0.012, 0.01, 0.003), at: [Math.sin(a) * 0.09, CY + Math.cos(a) * 0.09, -0.014], rot: [0, 0, -a], c: GOLD, glow: 0.7 }]);
  });
  toy.beam(0xf2c65a);

  return ({ t, turn, s, hover }) => {
    const awake = Math.max(turn, hover);
    // the hours disappear one after the other, then the ring fills again
    const gone = awake > 0 ? Math.floor(((hover ? t : s) * 3.2) % (HOURS + 3)) : 1;
    segments.forEach((m, i) => (m.visible = i >= Math.min(gone, HOURS)));
    chip.glow.value = awake * (0.35 + 0.35 * Math.sin(t * 3.5));
  };
};

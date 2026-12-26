// A glass model of a small office building on a walnut plinth, under its lit company sign. Someone is working late: the light wanders from floor to floor.
import { ball, box, clamp01, cyl, mix, pill, rbox } from "../kit";
import type { Bait, Paint } from "../toy";

const WALNUT = 0x5a3320;
const WALNUT_LIGHT = 0x7a4a2c;
const CREAM = 0xcdb78e;
const HONEY = 0xffb347;
const WALL = 0x8a5520;
const BRASS = 0xc89a52;
const HONEY_LIGHT = 0xffc66e;
const BASE = 0.032; // top of the plinth
const FLOOR = 0.072;
const Z = 0.02;

export const folivora: Bait = (toy) => {
  toy.beam(0xffc477);
  toy.solid([
    { g: rbox(0.24, BASE - 0.006, 0.14, 0.006), at: [0, (BASE - 0.006) / 2, Z], c: WALNUT },
    { g: rbox(0.236, 0.006, 0.136, 0.002), at: [0, BASE - 0.003, Z], c: WALNUT_LIGHT },
    // warm light spilling out under the house
    { g: box(0.226, 0.0015, 0.126), at: [0, BASE + 0.0006, Z], c: HONEY_LIGHT, glow: 0.55 },
  ]);
  // the company sign above and behind, on two slim posts
  const board = toy.group();
  toy.solid(
    [
      ...[-0.133, 0.293].map((x) => ({ g: cyl(0.0045, 0.39, 0.0045, 8), at: [x, 0.195, -0.066], c: BRASS }) as Paint),
      { g: rbox(0.484, 0.214, 0.006, 0.002), at: [0.08, 0.485, -0.064], c: HONEY_LIGHT, glow: 0.8 },
    ],
    board,
  );
  const sign = toy.panel(
    0.474,
    1536,
    662,
    (c) => {
      c.fillStyle = "#1a0e07";
      c.fillRect(0, 0, 1536, 662);
      c.textAlign = "center";
      c.textBaseline = "alphabetic";
      c.fillStyle = "#fff3d8";
      // each line as large as the plate allows; a long one is condensed, not shrunk
      const write = (text: string, y: number, px: number, weight: number) => {
        c.font = `${weight} ${px}px "Archivo", Arial, sans-serif`;
        c.fillText(text, 768, y, 1490);
      };
      c.font = '850 200px "Archivo", Arial, sans-serif';
      write("Folivora Solutions", 185, Math.min(200, (200 * 1490) / c.measureText("Folivora Solutions").width), 850);
      write("Working Student", 345, 150, 750);
      write("Software Engineering and Security", 490, 122, 700);
      c.fillStyle = "#ffcf85";
      write("Since December 2026", 630, 128, 750);
    },
    board,
  );
  sign.position.set(0.08, 0.485, -0.0605);
  // the sign is no projector: it goes dark with the room, and has left before the hologram stands
  for (const m of board.children as (typeof sign)[]) m.material.uniforms.uLit = { value: 0 };

  const floors = [0, 1, 2, 3].map((i) => {
    const g = toy.group();
    toy.solid(
      [
        { g: rbox(0.212, 0.007, 0.112, 0.002), at: [0, 0.0035, Z], c: CREAM },
        ...[-1, 1].flatMap((x) => [-1, 1].map((z) => ({ g: box(0.004, FLOOR - 0.007, 0.004), at: [x * 0.102, FLOOR / 2 + 0.0035, Z + z * 0.052], c: BRASS }) as Paint)),
        // a desk and a shelf, different on every floor
        { g: box(0.042, 0.004, 0.022), at: [-0.05 + i * 0.03, 0.028, Z], c: WALNUT_LIGHT },
        { g: box(0.004, 0.022, 0.018), at: [-0.068 + i * 0.03, 0.017, Z], c: WALNUT_LIGHT },
        { g: box(0.004, 0.022, 0.018), at: [-0.032 + i * 0.03, 0.017, Z], c: WALNUT_LIGHT },
        { g: box(0.022, 0.017, 0.002), at: [-0.05 + i * 0.03, 0.04, Z - 0.006], c: 0x1c2430 },
        { g: box(0.03, 0.042, 0.012), at: [i % 2 ? -0.075 : 0.075, 0.028, Z - 0.04], c: WALNUT },
      ],
      g,
    );
    // the lit back wall: its glow is the lamp of this floor
    const room = toy.solid([{ g: box(0.2, FLOOR - 0.01, 0.003), at: [0, FLOOR / 2 + 0.002, Z - 0.052], c: WALL, glow: 1.5 }, { g: ball(0.0055, 10), at: [0.03 - i * 0.02, FLOOR - 0.008, Z], c: 0xffd990, glow: 1 }], g);
    const glass = toy.glass([{ g: box(0.208, FLOOR - 0.008, 0.108), at: [0, FLOOR / 2 + 0.003, Z], c: 0xffe2b8 }], g);
    return { g, room, glass };
  });
  const roof = toy.group();
  toy.solid(
    [
      { g: rbox(0.224, 0.012, 0.124, 0.004), at: [0, 0.006, Z], c: WALNUT },
      { g: rbox(0.06, 0.005, 0.04, 0.002), at: [0.05, 0.014, Z], c: CREAM },
    ],
    roof,
  );
  // the one who works late
  const person = toy.solid([
    { g: cyl(0.0085, 0.022, 0.005, 10), at: [0, 0.011, 0], c: 0x241308 },
    { g: ball(0.0062, 10), at: [0, 0.028, 0], c: 0x241308 },
    { g: pill(0.0022, 0.012), at: [0.006, 0.018, 0.004], rot: [-1, 0, 0], c: 0x241308 },
  ]);
  return ({ t, turn, s, hover, lit, open }) => {
    const awake = Math.max(turn, hover);
    // one floor after the other while it is its turn, otherwise the second floor stays lit
    const at = awake > 0 ? ((hover > 0 ? t : s) / 0.95) % 4 : 1;
    const down = clamp01(lit);
    board.visible = !open;
    floors.forEach(({ g, room, glass }, i) => {
      const near = Math.max(0, 1 - Math.abs(at - i - 0.5) * 1.5);
      room.glow.value = mix(-0.75, 0.9, awake > 0 ? near * awake : i === 1 ? 0.6 : 0.12);
      g.position.y = BASE + i * mix(FLOOR, 0.004, down);
      g.visible = i === 0 || down < 0.9;
      glass.visible = down < 0.5;
    });
    roof.position.y = BASE + 3 * mix(FLOOR, 0.004, down) + FLOOR;
    const floor = Math.floor(at);
    const walk = Math.sin((hover > 0 ? t : s) * 2.4) * awake;
    person.position.set(0.02 + 0.045 * walk, BASE + floor * mix(FLOOR, 0.004, down) + 0.007, Z + 0.022);
    person.position.y += Math.abs(Math.sin(t * 9)) * 0.0015 * awake;
    person.visible = down < 0.5;
  };
};

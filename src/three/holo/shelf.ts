// The objects on the shelf. They take turns, so the room stays calm: one moves, now and then a second one.
import { type IUniform, type PerspectiveCamera, type Scene, Vector3 } from "three";
import type { WorkspaceState } from "../../state/store";
import type { Thing } from "../interact";
import { clamp, damp } from "../math";
import { breathe } from "../load";
import { BAITS } from "./baits";
import { createToy } from "./toy";

/** From the item's face centre down to the top of its stand (build.py). */
const STAND = 0.398;
const TURN = 4.2;
const REST = 1.1;

export async function createShelf(things: Map<string, Thing>, into: Scene, uDim: IUniform<number>) {
  const toys: { id: string; toy: ReturnType<typeof createToy>; at: Vector3; order: number; move: ReturnType<(typeof BAITS)[keyof typeof BAITS]>; hover: number; lit: number; started: boolean }[] = [];
  for (const [order, [id, build]] of Object.entries(BAITS).entries()) {
    const thing = things.get(`holo-${id}`);
    if (!thing) continue;
    await breathe(); // one object per task
    const at = new Vector3(thing.face.p.x, thing.face.p.y - STAND, thing.face.p.z - 0.04);
    const toy = createToy(uDim, at.y, id === "folivora" ? 0 : undefined);
    toy.root.position.copy(at);
    into.add(toy.root);
    // not one after the other along the shelf
    toys.push({ id: `holo-${id}`, toy, at, order, move: build(toy), hover: 0, lit: 0, started: false });
  }
  const n = toys.length;
  let clock = 0;
  const probe = new Vector3();
  const pointer = new Vector3();
  return {
    /** `mouse` in normalised device coordinates. Says whether the shelf is in view and alive. */
    update(state: WorkspaceState, dt: number, camera: PerspectiveCamera, reduced: boolean, mouse: { x: number; y: number } | null, lit: (id: string) => number) {
      let alive = false;
      let changed = false;
      if (!reduced) clock += dt;
      const round = clock / (TURN + REST);
      const slot = Math.floor(round);
      const s = (round - slot) * (TURN + REST);
      const envelope = clamp(s / 0.4, 0, 1) * clamp((TURN - s) / 0.4, 0, 1);
      if (mouse) pointer.set(mouse.x, mouse.y, 0.5).unproject(camera).sub(camera.position).normalize();
      for (const toy of toys) {
        const hover = state.hovered === toy.id ? 1 : 0;
        const glow = lit(toy.id);
        if (toy.hover !== hover || toy.lit !== glow) {
          toy.hover = reduced ? hover : damp(toy.hover, hover, dt, 9);
          toy.lit = reduced ? glow : damp(toy.lit, glow, dt, 5);
          toy.toy.lit.value = Math.max(toy.lit, toy.hover * 0.35);
          changed = true;
        }
        probe.copy(toy.at).project(camera);
        const seen = probe.z < 1 && Math.abs(probe.x) < 1.15 && Math.abs(probe.y) < 1.3;
        if (toy.started && (reduced || !seen)) continue;
        toy.started = true;
        alive ||= seen && !reduced;
        // where the pointer is on a plane between the visitor and the shelf
        let yaw = 0;
        let pitch = 0;
        if (mouse && !reduced) {
          const k = (camera.position.z - toy.at.z - 0.5) / -pointer.z;
          yaw = clamp(Math.atan2(camera.position.x + pointer.x * k - toy.at.x, 0.5), -1, 1);
          pitch = clamp(Math.atan2(camera.position.y + pointer.y * k - toy.at.y - 0.12, 0.5), -0.5, 0.4);
        }
        const mine = !state.focus && (slot * 3) % n === toy.order;
        toy.move({ t: clock, turn: mine && !reduced ? envelope : 0, s, hover: toy.hover, yaw, pitch, lit: toy.lit, open: glow > 0 });
      }
      return { alive, changed: changed || alive };
    },
    dispose() {
      for (const t of toys) t.toy.dispose();
    },
  };
}

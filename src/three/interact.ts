import { type Object3D, Quaternion, Vector3 } from "three";
import { SCENES, type WorkspaceState } from "../state/store";
import type { Room } from "./load";
import { damp } from "./math";

const X = new Vector3(1, 0, 0);

/** Everything in the room that moves. `update` returns true while something is still moving. */
export function createInteractions(room: Room) {
  const tweens: { value: number; goal(s: WorkspaceState, scene: number): number; apply(v: number): void }[] = [];
  const add = (start: number, goal: (s: WorkspaceState, scene: number) => number, apply: (v: number) => void) =>
    tweens.push({ value: start, goal, apply });

  const lid = room.nodes.get("laptop_lid");
  if (lid) {
    const closed = lid.quaternion.clone();
    const turn = new Quaternion();
    add(
      0,
      (_, scene) => (scene >= SCENES.indexOf("skills") ? 1 : 0),
      (v) => lid.quaternion.copy(closed).multiply(turn.setFromAxisAngle(X, v * room.anchors.lidOpen)),
    );
  }

  /** slide along local +Z while hovered */
  const slide = (name: string, o: Object3D, by: number) => {
    const rest = o.position.clone();
    const out = new Vector3(0, 0, 1).applyQuaternion(o.quaternion);
    add(
      0,
      (s) => (s.hovered === name ? by : 0),
      (v) => o.position.copy(rest).addScaledVector(out, v),
    );
  };

  for (const [name, o] of room.nodes) {
    if (name.startsWith("book_")) slide(name, o, 0.06);
    else if (name.startsWith("award_")) slide(name, o, 0.02);
    else if (name.startsWith("marker_")) {
      const scale = o.scale.clone();
      const id = name.slice(7);
      add(
        1,
        (s, scene) => (SCENES[scene] === id ? 1.3 : 1) + (s.hovered === name ? 0.15 : 0),
        (v) => o.scale.copy(scale).multiplyScalar(v),
      );
    }
  }
  add(
    0,
    (s) => (s.lampOn ? 1 : 0),
    (v) => {
      room.uLamp.value = v;
    },
  );

  return {
    update(state: WorkspaceState, scene: number, dt: number, snap: boolean): boolean {
      let moving = false;
      for (const t of tweens) {
        const goal = t.goal(state, scene);
        if (t.value === goal) continue;
        t.value = snap ? goal : damp(t.value, goal, dt, 7);
        t.apply(t.value);
        moving ||= t.value !== goal;
      }
      return moving;
    },
  };
}

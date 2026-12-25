import { Box3, type Object3D, type PerspectiveCamera, Vector3 } from "three";
import type { Face } from "./camera";

const v = new Vector3();

export const facePoints = (face: Face): Vector3[] =>
  [-1, 1].flatMap((x) =>
    [-1, 1].map((y) => new Vector3((x * face.w) / 2, (y * face.h) / 2, 0).applyQuaternion(face.q).add(face.p)),
  );

export function boxPoints(o: Object3D): Vector3[] {
  const b = new Box3().setFromObject(o);
  return [0, 1, 2, 3, 4, 5, 6, 7].map(
    (i) => new Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z),
  );
}

/** Bounding rectangle of world points in canvas pixels, or null if any is behind the camera. */
export function screenRect(points: Vector3[], camera: PerspectiveCamera, width: number, height: number) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const point of points) {
    v.copy(point).applyMatrix4(camera.matrixWorldInverse);
    if (v.z > -camera.near) return null;
    v.applyMatrix4(camera.projectionMatrix);
    const x = ((v.x + 1) / 2) * width;
    const y = ((1 - v.y) / 2) * height;
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

const VARS = ["x", "y", "w", "h"] as const;

/** Lays one [data-screen] element over its object; the interface's CSS does the rest. */
export function createDock() {
  let el: HTMLElement | null = null;
  let applied = "";
  const clear = () => {
    if (!el) return;
    el.removeAttribute("data-docked");
    for (const k of VARS) el.style.removeProperty(`--screen-${k}`);
    el = null;
    applied = "";
  };
  return {
    dock(target: HTMLElement, r: { x: number; y: number; width: number; height: number }, full: boolean) {
      const values = [r.x, r.y, r.width, r.height].map(Math.round);
      const key = `${values} ${full}`;
      if (target === el && key === applied) return;
      if (target !== el) clear();
      el = target;
      applied = key;
      values.forEach((n, i) => target.style.setProperty(`--screen-${VARS[i]}`, `${n}px`));
      target.setAttribute("data-docked", full ? "full" : "");
    },
    clear,
  };
}

import { Mesh, type Object3D, type PerspectiveCamera, Vector3 } from "three";

const v = new Vector3();

/** Projected bounding rectangle of a screen quad in canvas pixels, or null if it is behind the camera. */
export function screenRect(screen: Object3D, camera: PerspectiveCamera, width: number, height: number) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  let behind = false;
  screen.updateWorldMatrix(true, true);
  screen.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const { min, max } = o.geometry.boundingBox!;
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z);
      v.applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      if (v.z > -camera.near) behind = true;
      v.applyMatrix4(camera.projectionMatrix);
      const x = ((v.x + 1) / 2) * width;
      const y = ((1 - v.y) / 2) * height;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  });
  return behind || x1 < x0 ? null : { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

const VARS = ["x", "y", "w", "h"] as const;

export function createDock() {
  const docked = new Map<HTMLElement, () => void>();
  return {
    dock(el: HTMLElement, r: { x: number; y: number; width: number; height: number }) {
      if (!docked.has(el)) {
        // going fixed takes the element out of flow; hold the section height so scroll does not move
        const section = el.closest<HTMLElement>("[data-scene]");
        const before = section?.style.minHeight ?? "";
        if (section) section.style.minHeight = `${section.offsetHeight}px`;
        docked.set(el, () => {
          el.removeAttribute("data-docked");
          for (const k of VARS) el.style.removeProperty(`--screen-${k}`);
          if (section) section.style.minHeight = before;
        });
      }
      [r.x, r.y, r.width, r.height].forEach((n, i) => el.style.setProperty(`--screen-${VARS[i]}`, `${Math.round(n)}px`));
      el.setAttribute("data-docked", "");
    },
    clear() {
      for (const undo of docked.values()) undo();
      docked.clear();
    },
  };
}

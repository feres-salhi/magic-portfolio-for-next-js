// Pure helpers. No imports, so `node --test` can load this file as is.

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Exponential approach. dt is clamped so a frame after a long idle cannot teleport. */
export function damp(current: number, target: number, dt: number, lambda = 4): number {
  const next = target + (current - target) * Math.exp(-lambda * Math.min(dt, 1 / 30));
  return Math.abs(next - target) < 0.001 ? target : next;
}

export const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Carries an old speed into a new flight: g(0)=0, g'(0)=1, g(1)=g'(1)=0. */
export const carry = (t: number) => t * (1 - t) * (1 - t);

const DEG = Math.PI / 180;

/** Vertical fov in degrees of an anchor pose: widened until `width` metres fit sideways. */
export function poseFov(fov: number, width: number, distance: number, aspect: number): number {
  return Math.min(80, Math.max(fov, (2 * Math.atan(width / (2 * distance * aspect))) / DEG));
}

export const HEADER = 64;
/** "Back to room" sits under the header; low screens have room for it beside the item */
const BACK = 52;
export const CAPTION = 72;
/** Pixels around the open notebook: the page buttons and Back stand beside it. */
export const BOOK = { side: 150, top: HEADER + 20, bottom: 20 };

/**
 * Camera distance and fov so that a w x h face fits between header and caption of a vw x vh viewport.
 * `drop` is how far the camera sits below the face centre, so the face is centred in the free area.
 */
export function fitFace(w: number, h: number, vw: number, vh: number, maxDistance: number, keep?: { side: number; top: number; bottom: number }) {
  let fov = 35;
  const margin = keep ? 0 : vw < 600 ? 8 : 24;
  const availW = Math.max(1, vw - 2 * (keep?.side ?? margin));
  const top = keep?.top ?? HEADER + (vh < 500 ? 0 : BACK);
  const bottom = keep?.bottom ?? CAPTION;
  const availH = Math.max(1, vh - top - bottom - 2 * margin);
  // metres per pixel the view needs, times the viewport height
  const span = Math.max(w / availW, h / availH) * vh;
  let distance = span / (2 * Math.tan((fov * DEG) / 2));
  if (distance > maxDistance) {
    distance = maxDistance;
    fov = Math.min(80, (2 * Math.atan(span / (2 * distance))) / DEG);
  }
  const perPixel = (2 * distance * Math.tan((fov * DEG) / 2)) / vh;
  return { distance, fov, drop: ((bottom - top) / 2) * perPixel };
}

/** The hologram's text: a column on the left, or a strip below on an upright phone. The same numbers are in globals.css. */
export const holoPanel = (vw: number, vh: number) =>
  vw / vh < 0.8 ? { left: 0, bottom: clamp(vh * 0.36, 250, 330) } : { left: clamp(vw * (vh <= 640 ? 0.34 : 0.25), 230, 360) + 24, bottom: 8 };

/** fitFace for a hologram: centred in the window, moved to the right only as far as the text needs. */
export function fitHolo(w: number, h: number, vw: number, vh: number, maxDistance: number, fov = 35) {
  const { left, bottom } = holoPanel(vw, vh);
  const margin = vw < 600 ? 6 : 16;
  const top = HEADER + (left ? 0 : BACK);
  const span = Math.max(w / Math.max(1, vw - left - 2 * margin), h / Math.max(1, vh - top - bottom - 2 * margin)) * vh;
  let distance = span / (2 * Math.tan((fov * DEG) / 2));
  if (distance > maxDistance) {
    distance = maxDistance;
    fov = Math.min(80, (2 * Math.atan(span / (2 * distance))) / DEG);
  }
  const perPixel = span / vh;
  const shift = left ? Math.max(0, left + margin + w / 2 / perPixel - vw / 2) : 0;
  return { distance, fov, drop: ((bottom - top) / 2) * perPixel, side: -shift * perPixel };
}

export const ROOM = { min: [-2.55, 0.05, -1.55], max: [2.55, 2.75, 2.55] } as const;

/** How far one can go from `p` along the unit vector `n` before leaving the room. */
export function roomDistance(p: readonly number[], n: readonly number[]): number {
  let best = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(n[i]) < 1e-6) continue;
    best = Math.min(best, ((n[i] > 0 ? ROOM.max[i] : ROOM.min[i]) - p[i]) / n[i]);
  }
  return Math.max(0.1, best);
}

/** A press that moves further than this is a drag, never a click. */
export const isDrag = (dx: number, dy: number, touch: boolean) => Math.hypot(dx, dy) > (touch ? 10 : 6);

const DOCK_WIDTH: Record<string, number> = { monitor: 560, laptop: 560, news: 480, notebook: 800, phone: 220 };

/** A screen is only worth docking when the DOM on it would be usable. */
export const dockable = (screen: string, width: number) => width >= (DOCK_WIDTH[screen] ?? 560);

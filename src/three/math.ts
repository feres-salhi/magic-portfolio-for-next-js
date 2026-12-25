// Pure helpers. No imports, so `node --test` can load this file as is.

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Scroll position to camera progress. `tops[i]` is the document offset of section i, `h` the canvas
 * height. A section dwells at i, then travel to i+1 takes the last 0.5 h before the next one starts.
 */
export function progressAt(y: number, tops: readonly number[], h: number): number {
  let i = 0;
  while (i < tops.length - 1 && y >= tops[i + 1]) i++;
  if (i >= tops.length - 1) return i;
  const travel = Math.min(0.5 * h, tops[i + 1] - tops[i]);
  if (travel <= 0) return i;
  const u = clamp((y - (tops[i + 1] - travel)) / travel, 0, 1);
  return i + u * u * (3 - 2 * u);
}

/** Exponential approach. dt is clamped so a frame after a long idle cannot teleport. */
export function damp(current: number, target: number, dt: number, lambda = 4): number {
  const next = target + (current - target) * Math.exp(-lambda * Math.min(dt, 1 / 30));
  return Math.abs(next - target) < 0.001 ? target : next;
}

/** Vertical fov in degrees, widened so that nothing composed at `ref` aspect is cut off sideways. */
export function fitFov(fov: number, aspect: number, ref: number): number {
  if (aspect >= ref) return fov;
  const half = Math.tan((fov * Math.PI) / 360);
  return (Math.atan((half * ref) / aspect) * 360) / Math.PI;
}

/** A screen is only worth docking when the DOM on it would be usable. */
export const dockable = (screen: string, width: number) => width >= (screen === "phone" ? 220 : 560);

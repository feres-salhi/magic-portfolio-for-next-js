// Camera flights, free of DOM and renderer so `node --test` can check them.
import { Quaternion, Vector3 } from "three";
import { carry, smootherstep } from "./math.ts";

export interface Shot {
  p: Vector3;
  q: Quaternion;
  fov: number;
}

/** Speed of a shot: metres/s, local rotation vector rad/s, degrees of fov/s. */
export interface Velocity {
  v: Vector3;
  w: Vector3;
  f: number;
}

export interface Flight {
  from: Shot;
  to: Shot;
  velocity: Velocity;
  duration: number;
  arc: Vector3;
}

export const createShot = (): Shot => ({ p: new Vector3(), q: new Quaternion(), fov: 50 });
export const createVelocity = (): Velocity => ({ v: new Vector3(), w: new Vector3(), f: 0 });

export function copyShot(out: Shot, a: Shot): Shot {
  out.p.copy(a.p);
  out.q.copy(a.q);
  out.fov = a.fov;
  return out;
}

const axis = new Vector3();
const step = new Quaternion();

export function velocityBetween(prev: Shot, next: Shot, dt: number, out: Velocity): Velocity {
  if (!(dt > 0)) {
    out.v.set(0, 0, 0);
    out.w.set(0, 0, 0);
    out.f = 0;
    return out;
  }
  out.v.subVectors(next.p, prev.p).divideScalar(dt);
  step.copy(prev.q).invert().multiply(next.q);
  if (step.w < 0) step.set(-step.x, -step.y, -step.z, -step.w);
  const s = Math.sqrt(step.x * step.x + step.y * step.y + step.z * step.z);
  out.w.set(step.x, step.y, step.z).multiplyScalar(s > 1e-9 ? (2 * Math.atan2(s, step.w)) / s / dt : 0);
  out.f = (next.fov - prev.fov) / dt;
  return out;
}

/** Shot at `time` seconds into the flight. Returns true once it has arrived. */
export function sample(flight: Flight, time: number, out: Shot): boolean {
  const { from, to, velocity, duration, arc } = flight;
  const t = Math.min(1, Math.max(0, time / duration));
  if (t === 1) {
    copyShot(out, to);
    return true;
  }
  const e = smootherstep(t);
  const g = carry(t) * duration;
  out.p.copy(from.p).addScaledVector(velocity.v, g).lerp(to.p, e);
  // zero value and zero slope at both ends
  out.p.addScaledVector(arc, Math.sin(Math.PI * t) ** 2);
  const angle = velocity.w.length() * g;
  out.q.copy(from.q);
  if (angle > 1e-9) out.q.multiply(step.setFromAxisAngle(axis.copy(velocity.w).normalize(), angle));
  out.q.slerp(to.q, e);
  out.fov = (from.fov + velocity.f * g) * (1 - e) + to.fov * e;
  return false;
}

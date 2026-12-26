// The camera state machine: intro, free look, flights and focus. No DOM, no renderer.
import { Box3, Euler, Quaternion, Vector3 } from "three";
import type { WorkspaceState } from "../state/store";
import { BOOK, clamp, damp, fitFace, fitHolo, poseFov, roomDistance } from "./math";
import { copyShot, createShot, createVelocity, sample, velocityBetween, type Flight } from "./transition";

export interface Pose {
  position: [number, number, number];
  target: [number, number, number];
  /** vertical degrees */
  fov: number;
  /** metres that must fit sideways at the target distance */
  width: number;
}

export interface Anchors {
  poses: Record<"home" | "start", { landscape: Pose; portrait: Pose }>;
  walk: { x: [number, number]; z: [number, number] };
}

/** The readable face of an item at rest. */
export interface Face {
  p: Vector3;
  q: Quaternion;
  w: number;
  h: number;
  /** how far the item comes out along its normal when focused */
  slide: number;
  /** a hologram: the picture leaves room for the text beside it */
  holo?: boolean;
  /** the open notebook: no caption, and room beside it for the page buttons */
  book?: boolean;
}

export type Mode = WorkspaceState["camera"];

const PITCH: [number, number] = [-0.75, 0.55];
const ZOOM: [number, number] = [0.5, 1.2];
const TURN_SPEED = 1.6;
const WALK_SPEED = 1.2;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function createController(
  anchors: Anchors,
  faces: Map<string, Face>,
  obstacles: Box3[],
  /** with reduced motion: calls `cut` in the middle of a short fade and returns true */
  fade: (cut: () => void) => boolean,
) {
  const shot = createShot();
  const prev = createShot();
  let prevDt = 0;
  const flight: Flight = { from: createShot(), to: createShot(), velocity: createVelocity(), duration: 1, arc: new Vector3() };
  let flying = false;
  let time = 0;
  let mode: Mode = "free";
  let focus: string | null = null;
  let width = 1;
  let height = 1;

  const free = { yaw: 0, pitch: 0, p: new Vector3(), zoom: 1 };
  let zoomGoal = 1;
  let turnLeft = 0;
  const fling = [0, 0];
  const keys = [0, 0]; // turn, walk
  const speed = [0, 0];
  /** the visitor has not moved since home, so a rotated screen gets the other home pose */
  let atHome = true;

  const euler = new Euler(0, 0, 0, "YXZ");
  const v = new Vector3();
  const n = new Vector3();

  const layout = () => (width / height < 0.8 ? "portrait" : "landscape");
  const anchor = (name: "home" | "start") => anchors.poses[name][layout()];
  const anchorFov = (pose: Pose) =>
    poseFov(pose.fov, pose.width, v.fromArray(pose.position).distanceTo(n.fromArray(pose.target)), width / height);

  function toFree(pose: Pose, out: { yaw: number; pitch: number; p: Vector3 }) {
    v.fromArray(pose.target).sub(n.fromArray(pose.position)).normalize();
    out.yaw = Math.atan2(-v.x, -v.z);
    out.pitch = Math.asin(v.y);
    out.p.fromArray(pose.position);
  }

  function goHome() {
    toFree(anchor("home"), free);
    free.zoom = zoomGoal = 1;
    turnLeft = 0;
    fling[0] = fling[1] = 0;
    atHome = true;
  }

  function goal(out = shot) {
    const face = focus ? faces.get(focus) : undefined;
    if (!face) {
      out.p.copy(free.p);
      out.q.setFromEuler(euler.set(free.pitch, free.yaw, 0));
      out.fov = clamp(anchorFov(anchor("home")) * free.zoom, 18, 90);
      return out;
    }
    n.set(0, 0, 1).applyQuaternion(face.q);
    out.p.copy(face.p).addScaledVector(n, face.slide);
    const far = Math.min(2.2, roomDistance(out.p.toArray(), n.toArray()));
    const fit = face.holo ? fitHolo(face.w, face.h, width, height, far) : { side: 0, ...fitFace(face.w, face.h, width, height, far, face.book && width >= 1000 ? BOOK : undefined) };
    out.p.addScaledVector(n, fit.distance).addScaledVector(v.set(0, 1, 0).applyQuaternion(face.q), -fit.drop).addScaledVector(v.set(1, 0, 0).applyQuaternion(face.q), fit.side);
    out.q.copy(face.q);
    out.fov = fit.fov;
    return out;
  }

  /** Lift the arc, away from the back wall, until the path stays out of the furniture. */
  function chooseArc() {
    const distance = flight.from.p.distanceTo(flight.to.p);
    const base = Math.min(0.12, distance * 0.06);
    const blocking = obstacles.filter((b) => !b.containsPoint(flight.from.p) && !b.containsPoint(flight.to.p));
    let best = 0;
    let fewest = Infinity;
    for (let k = 0; k < 5 && fewest > 0; k++) {
      flight.arc.set(0, base + k * 0.15, (base + k * 0.2) * 0.6);
      let hits = 0;
      for (let i = 1; i < 24; i++) {
        sample(flight, (flight.duration * i) / 24, prev);
        for (const b of blocking) if (b.containsPoint(prev.p)) hits++;
      }
      if (hits < fewest) {
        fewest = hits;
        best = k;
      }
    }
    flight.arc.set(0, base + best * 0.15, (base + best * 0.2) * 0.6);
  }

  function arrive() {
    flying = false;
    mode = focus ? "focused" : "free";
  }

  function fly(duration: number, kind: Mode = "travelling") {
    mode = kind;
    const faded = fade(() => {
      goal();
      copyShot(prev, shot);
      arrive();
    });
    if (faded) {
      flying = false;
      return;
    }
    velocityBetween(prev, shot, prevDt, flight.velocity);
    copyShot(flight.from, shot);
    goal(flight.to);
    flight.duration = duration;
    time = 0;
    flying = true;
    chooseArc(); // uses `prev` as scratch
    copyShot(prev, shot);
    prevDt = 0;
  }

  function steer() {
    atHome = false;
    mode = "free";
  }

  return {
    shot,
    get mode() {
      return mode;
    },
    get focus() {
      return focus;
    },
    /** true while the visitor may look around */
    get open() {
      return !focus && !flying && mode === "free";
    },
    free,

    resize(w: number, h: number) {
      width = w;
      height = h;
      if (mode === "intro" && !flying) return this.begin(true);
      if (atHome && !flying) goHome();
      if (flying) goal(flight.to);
      else goal();
    },

    /** Put the camera on the first picture: `start` before an intro, otherwise `home`. */
    begin(intro: boolean) {
      goHome();
      goal();
      if (intro) {
        const at = { yaw: 0, pitch: 0, p: new Vector3() };
        toFree(anchor("start"), at);
        shot.p.copy(at.p);
        shot.q.setFromEuler(euler.set(at.pitch, at.yaw, 0));
        shot.fov = anchorFov(anchor("start"));
      }
      mode = intro ? "intro" : "free";
      copyShot(prev, shot);
    },
    intro() {
      fly(2.6, "intro");
    },
    /** Any input during the intro (or before it): glide home instead. */
    skip() {
      if (focus || (flying && mode !== "intro")) return;
      if (flying || shot.p.distanceToSquared(free.p) > 1e-6) fly(0.7);
    },

    setFocus(id: string | null) {
      const next = id && faces.has(id) ? id : null;
      if (next === focus) return;
      const from = focus;
      focus = next;
      turnLeft = 0;
      fling[0] = fling[1] = speed[0] = speed[1] = keys[0] = keys[1] = 0;
      zoomGoal = free.zoom;
      const distance = next ? shot.p.distanceTo(goal(flight.to).p) : 0;
      fly(!next ? 1.1 : !from ? 1.4 : 1.4 + 0.6 * clamp((distance - 0.5) / 2.5, 0, 1));
    },

    /** Drag: angles in radians. */
    look(yaw: number, pitch: number) {
      if (!this.open) return;
      free.yaw += yaw;
      free.pitch = clamp(free.pitch + pitch, ...PITCH);
      fling[0] = fling[1] = turnLeft = 0;
      steer();
    },
    fling(yawSpeed: number, pitchSpeed: number) {
      if (!this.open) return;
      fling[0] = clamp(yawSpeed, -4, 4);
      fling[1] = clamp(pitchSpeed, -2, 2);
    },
    zoomBy(factor: number) {
      if (!this.open) return;
      zoomGoal = clamp(zoomGoal * factor, ...ZOOM);
      steer();
    },
    keys(turn: number, walk: number) {
      keys[0] = turn;
      keys[1] = walk;
    },
    /** -1 left, 1 right: one smooth 45 degree step */
    turn(direction: -1 | 1) {
      if (!this.open) return;
      const by = -direction * (Math.PI / 4);
      steer();
      if (fade(() => (free.yaw += by))) return;
      turnLeft += by;
    },
    reset() {
      if (focus) return;
      goHome();
      fly(1.2);
    },
    /** Turn the free camera until the item is comfortably in view. */
    face(id: string) {
      const face = faces.get(id);
      if (!face || focus || flying) return;
      v.copy(face.p).sub(free.p).normalize();
      const yaw = wrap(Math.atan2(-v.x, -v.z) - free.yaw);
      const pitch = clamp(Math.asin(v.y), ...PITCH);
      const half = (shot.fov * Math.PI) / 360;
      const halfWide = Math.atan(Math.tan(half) * (width / height));
      if (Math.abs(yaw) < halfWide * 0.6 && Math.abs(pitch - free.pitch) < half * 0.6) return;
      free.yaw += yaw;
      free.pitch = pitch;
      atHome = false;
      fly(0.9);
    },

    /** Advance by dt seconds. True while the camera has more to do. */
    update(dt: number): boolean {
      copyShot(prev, shot);
      prevDt = dt;
      if (flying) {
        time += dt;
        if (sample(flight, time, shot)) arrive();
        return true;
      }
      if (focus) return false; // the pose only changes with the focus or the size
      if (mode !== "free") return false; // waiting for a fade or for the intro
      let moving = false;
      for (const i of [0, 1]) {
        speed[i] = damp(speed[i], keys[i], dt, 10);
        moving ||= speed[i] !== 0 || keys[i] !== 0;
      }
      if (moving) atHome = false;
      free.yaw -= speed[0] * TURN_SPEED * dt;
      if (speed[1]) {
        const step = speed[1] * WALK_SPEED * dt;
        free.p.x = clamp(free.p.x - Math.sin(free.yaw) * step, ...anchors.walk.x);
        free.p.z = clamp(free.p.z - Math.cos(free.yaw) * step, ...anchors.walk.z);
      }
      if (turnLeft) {
        const rest = damp(turnLeft, 0, dt, 8);
        free.yaw += turnLeft - rest;
        turnLeft = rest;
        moving = true;
      }
      if (fling[0] || fling[1]) {
        free.yaw += fling[0] * dt;
        free.pitch = clamp(free.pitch + fling[1] * dt, ...PITCH);
        const keep = Math.exp(-6 * dt);
        for (const i of [0, 1]) fling[i] = Math.abs(fling[i]) < 0.02 ? 0 : fling[i] * keep;
        moving = true;
      }
      if (free.zoom !== zoomGoal) {
        free.zoom = damp(free.zoom, zoomGoal, dt, 12);
        moving = true;
      }
      goal();
      return moving;
    },
    /** The loop is going to sleep: whatever speed there was is over. */
    rest() {
      prevDt = 0;
    },
  };
}

export type Controller = ReturnType<typeof createController>;

import assert from "node:assert/strict";
import { test } from "node:test";
import { Quaternion, Vector3 } from "three";
import { BOOK, carry, damp, dockable, fitFace, isDrag, poseFov, roomDistance, smootherstep } from "./math.ts";
import { createShot, createVelocity, sample, velocityBetween, type Flight, type Shot } from "./transition.ts";

const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const Y = new Vector3(0, 1, 0);
const shot = (x: number, y: number, z: number, yaw: number, fov: number): Shot => ({
  p: new Vector3(x, y, z),
  q: new Quaternion().setFromAxisAngle(Y, yaw),
  fov,
});

test("easing end values", () => {
  assert.equal(smootherstep(0), 0);
  assert.equal(smootherstep(1), 1);
  assert.equal(carry(0), 0);
  assert.equal(carry(1), 0);
  near(carry(1e-6) / 1e-6, 1, 1e-5);
  near(carry(1 - 1e-6) / 1e-6, 0, 1e-5);
});

const flight = (from: Shot, to: Shot, velocity = createVelocity()): Flight => ({
  from,
  to,
  velocity,
  duration: 1.4,
  arc: new Vector3(0, 0.1, 0.05),
});

test("a flight starts at its origin, ends on its target, at rest at both ends", () => {
  const f = flight(shot(0, 1.3, 0.6, 0, 52), shot(1.5, 1, -0.5, 1.2, 35));
  const a = createShot();
  const b = createShot();
  assert.ok(!sample(f, 0, a));
  near(a.p.distanceTo(f.from.p), 0);
  near(a.fov, 52);
  assert.ok(sample(f, 1.4, b));
  near(b.p.distanceTo(f.to.p), 0);
  near(b.q.angleTo(f.to.q), 0);
  for (const at of [0, 1.4 - 1e-3]) {
    sample(f, at, a);
    sample(f, at + 1e-3, b);
    assert.ok(velocityBetween(a, b, 1e-3, createVelocity()).v.length() < 0.01);
  }
});

test("interrupting keeps position, speed, turn rate and zoom rate", () => {
  const first = flight(shot(0, 1.3, 0.6, 0, 52), shot(1.5, 1, -0.5, 1.2, 35));
  const h = 1e-4;
  const before = createShot();
  const at = createShot();
  sample(first, 0.6 - h, before);
  sample(first, 0.6, at);
  const old = velocityBetween(before, at, h, createVelocity());
  assert.ok(old.v.length() > 0.5, "the test must interrupt a moving camera");

  const second = flight(at, shot(-1.6, 1.4, 0.5, -1, 40), old);
  second.arc.set(0, 0, 0);
  const start = createShot();
  const soon = createShot();
  sample(second, 0, start);
  near(start.p.distanceTo(at.p), 0);
  near(start.q.angleTo(at.q), 0, 1e-5);
  near(start.fov, at.fov);
  sample(second, h, soon);
  const now = velocityBetween(start, soon, h, createVelocity());
  assert.ok(now.v.distanceTo(old.v) < 0.01, `speed ${now.v.length()} vs ${old.v.length()}`);
  assert.ok(now.w.distanceTo(old.w) < 0.01, `turn ${now.w.length()} vs ${old.w.length()}`);
  near(now.f, old.f, 0.1);
});

test("anchor fov widens to keep the width in view, capped at 80", () => {
  assert.equal(poseFov(52, 1.8, 1.9, 16 / 9), 52);
  const narrow = poseFov(52, 1.8, 2, 0.75);
  near(2 * 2 * Math.tan((narrow * Math.PI) / 360) * 0.75, 1.8);
  assert.equal(poseFov(52, 10, 1, 0.5), 80);
});

test("a focused face fits between header and caption, closer than the wall behind", () => {
  for (const [w, h, vw, vh, max] of [
    [0.7, 0.4, 1440, 900, 2.2],
    [0.07, 0.15, 390, 844, 2.2],
    [1.2, 0.9, 390, 844, 2.2],
    [0.7, 0.4, 844, 390, 2.2],
  ]) {
    const fit = fitFace(w, h, vw, vh, max);
    const pxPerMetre = vh / (2 * fit.distance * Math.tan((fit.fov * Math.PI) / 360));
    assert.ok(fit.distance <= max + 1e-9 && fit.fov <= 80);
    assert.ok(w * pxPerMetre <= vw - 15.9 && h * pxPerMetre <= vh - 136 - 15.9, `${w}x${h} at ${vw}x${vh}`);
    const centre = vh / 2 - fit.drop * pxPerMetre;
    assert.ok(centre - (h * pxPerMetre) / 2 >= 64 && centre + (h * pxPerMetre) / 2 <= vh - 72);
  }
});

test("the open book leaves the room visible on both sides", () => {
  for (const [vw, vh] of [[1920, 1080], [1440, 900], [1280, 720], [1024, 768]]) {
    const { distance, fov } = fitFace(0.42, 0.28, vw, vh, 5, BOOK);
    const px = vh / (2 * distance * Math.tan((fov * Math.PI) / 360));
    assert.ok(0.42 * px <= vw - 2 * BOOK.side + 0.5 && 0.28 * px <= vh - BOOK.top - BOOK.bottom + 0.5, `${vw}x${vh}`);
  }
});

test("room distance", () => {
  near(roomDistance([0, 1, 0], [0, 0, 1]), 2.55);
  near(roomDistance([1, 1, 0], [-1, 0, 0]), 3.55);
});

test("drag thresholds and dock widths", () => {
  assert.ok(!isDrag(4, 4, false) && isDrag(5, 4, false) && !isDrag(7, 7, true) && isDrag(11, 0, true));
  assert.ok(!dockable("monitor", 559) && dockable("monitor", 560) && dockable("news", 480) && dockable("phone", 220));
});

test("damper ignores idle time and settles exactly", () => {
  assert.equal(damp(0, 1, 60), damp(0, 1, 1 / 30));
  let v = 0;
  let n = 0;
  while (v !== 1 && n < 1000) {
    v = damp(v, 1, 1 / 60);
    n++;
  }
  assert.ok(v === 1 && n / 60 < 2);
});

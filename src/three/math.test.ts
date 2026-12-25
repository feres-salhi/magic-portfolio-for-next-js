import assert from "node:assert/strict";
import { test } from "node:test";
import { damp, dockable, fitFov, progressAt } from "./math.ts";

const tops = [0, 1800, 3600, 5400];

test("sections dwell, then travel", () => {
  assert.equal(progressAt(0, tops, 900), 0);
  assert.equal(progressAt(1800 - 450, tops, 900), 0);
  assert.equal(progressAt(1800 - 225, tops, 900), 0.5);
  assert.equal(progressAt(1800, tops, 900), 1);
  assert.equal(progressAt(99999, tops, 900), 3);
  assert.equal(progressAt(-50, tops, 900), 0);
  assert.equal(progressAt(10, [], 900), 0);
});

test("progress never goes backwards while scrolling down, even with short sections", () => {
  let last = 0;
  for (let y = 0; y < 3000; y += 7) {
    const p = progressAt(y, [0, 300, 2000, 2100], 900);
    assert.ok(p >= last && p - last < 0.15, `jump at ${y}`);
    last = p;
  }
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

test("fov widens only below the composed aspect", () => {
  assert.equal(fitFov(35, 2.4, 16 / 9), 35);
  const narrow = fitFov(35, 4 / 3, 16 / 9);
  const hw = (fov: number, a: number) => Math.tan((fov * Math.PI) / 360) * a;
  assert.ok(Math.abs(hw(narrow, 4 / 3) - hw(35, 16 / 9)) < 1e-9);
});

test("dock thresholds", () => {
  assert.ok(!dockable("monitor", 559) && dockable("monitor", 560) && dockable("phone", 220));
});

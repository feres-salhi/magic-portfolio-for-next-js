import assert from "node:assert/strict";
import { test } from "node:test";
import { LEVELS, pickLevel } from "./quality.ts";

const level = (d: Parameters<typeof pickLevel>[0]) => LEVELS[pickLevel(d)].name;

test("each kind of device starts at its own level", () => {
  assert.equal(level({ memory: 8, cores: 8, touch: false }), "high");
  assert.equal(level({ cores: 8, touch: false }), "high"); // Safari and Firefox do not tell their memory
  assert.equal(level({ memory: 8, cores: 8, touch: true }), "medium");
  assert.equal(level({ memory: 4, cores: 8, touch: false }), "medium");
  assert.equal(level({ memory: 2, cores: 8, touch: true }), "low");
  assert.equal(level({ memory: 8, cores: 2, touch: false }), "low");
  assert.equal(level({ memory: 8, cores: 8, touch: false, saveData: true }), "low");
});

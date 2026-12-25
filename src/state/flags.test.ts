import assert from "node:assert/strict";
import { test } from "node:test";
import { FLAGS, flagById, parseFlags } from "./flags.ts";

test("stored flags are validated", () => {
  for (const bad of [null, "", "{", "null", "3", '"flag-1"', '{"0":"flag-1"}']) assert.deepEqual(parseFlags(bad), []);
  assert.deepEqual(parseFlags('["flag-3","nope",7,"flag-1","flag-1","__proto__"]'), ["flag-1", "flag-3"]);
});

test("three flags with their own strings", () => {
  assert.equal(new Set(FLAGS.map((f) => f.text)).size, 3);
  assert.ok(FLAGS.every((f) => /^flag\{[a-z_]+\}$/.test(f.text) && flagById(f.id) === f));
});

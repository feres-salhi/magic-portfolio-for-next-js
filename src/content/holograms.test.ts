import assert from "node:assert/strict";
import { test } from "node:test";
import { stepSeconds, stories } from "./holograms.ts";

test("every hologram text is short and complete, and stays long enough to read", () => {
  assert.equal(stories.length, 8);
  for (const { id, bait, steps } of stories) {
    assert.ok(bait && steps.length >= 6, id);
    assert.equal(new Set(steps.map((s) => s.id)).size, steps.length, `${id}: step ids repeat`);
    for (const s of steps) {
      const n = s.text.split(/\s+/).length;
      assert.ok(n >= 8 && n <= 35, `${id}/${s.id}: ${n} words`);
      assert.ok(!/[—–]/.test(s.title + s.text), `${id}/${s.id}: dash`);
      assert.ok(stepSeconds(s) >= n / 2.5 + 1.5, `${id}/${s.id}: too quick to read`);
    }
  }
});

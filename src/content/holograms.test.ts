import assert from "node:assert/strict";
import { test } from "node:test";
import { stepSeconds, stories } from "./holograms.ts";

test("every hologram text is short, plain and complete", () => {
  for (const { slug, bait, steps } of stories) {
    assert.ok(bait && steps.length >= 6, slug);
    assert.equal(new Set(steps.map((s) => s.id)).size, steps.length, `${slug}: step ids repeat`);
    for (const s of steps)
      for (const text of [s.simple, s.technical]) {
        const n = text.split(/\s+/).length;
        assert.ok(n >= 8 && n <= 35, `${slug}/${s.id}: ${n} words`);
        assert.ok(!/[—–]/.test(text), `${slug}/${s.id}: dash`);
      }
  }
});

test("a step lasts long enough to read either level", () => {
  for (const { steps } of stories)
    for (const s of steps) for (const text of [s.simple, s.technical]) assert.ok(stepSeconds(s) >= text.split(/\s+/).length / 2.5 + 1.5);
});

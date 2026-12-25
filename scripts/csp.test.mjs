import assert from "node:assert/strict";
import { test } from "node:test";
import { addCsp } from "./csp.mjs";

test("hashes inline scripts and sits before them", () => {
  const out = addCsp('<head><meta charSet="utf-8"/><script src="/a.js"></script></head><script>a()</script><script type="application/ld+json">{}</script>');
  assert.equal(out.match(/'sha256-/g).length, 1);
  assert.ok(out.indexOf("Content-Security-Policy") < out.indexOf("<script"));
  assert.ok(!out.includes("'unsafe-eval'"));
});

test("refuses to add a policy too late", () => {
  assert.throws(() => addCsp('<script></script><meta charSet="utf-8"/>'));
});

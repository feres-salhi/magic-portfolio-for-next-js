import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { age, getNews, isLive, parseNews, REFRESH, startNews, wrap } from "./news.ts";

const NOW = Date.parse("2026-12-25T12:00:00Z");
const item = { title: "A real title", url: "https://example.com/a", source: "S", category: "AI", time: NOW - 60_000 };
const answer = { updated: NOW, failed: [], items: [item] };

test("validation", () => {
  assert.equal(parseNews(answer, NOW)?.items.length, 1);
  for (const bad of [null, "x", [], {}, { ...answer, updated: "1" }, { ...answer, updated: NaN }, { ...answer, items: {} }])
    assert.equal(parseNews(bad, NOW), null);
  const items = [
    item,
    null,
    { ...item, url: "http://example.com/a" },
    { ...item, url: "javascript:alert(1)" },
    { ...item, url: "https://u:p@example.com/" },
    { ...item, url: "nonsense" },
    { ...item, title: "" },
    { ...item, title: "x".repeat(201) },
    { ...item, source: 3 },
    { ...item, time: 1e18 },
  ];
  assert.deepEqual(parseNews({ ...answer, items }, NOW)?.items, [item]);
  assert.equal(parseNews({ ...answer, items: [null] }, NOW), null);
});

test("live and age", () => {
  assert.equal(isLive({ ok: true, updated: NOW - 19 * 60_000 }, NOW), true);
  assert.equal(isLive({ ok: true, updated: NOW - 20 * 60_000 }, NOW), false);
  assert.equal(isLive({ ok: false, updated: NOW }, NOW), false);
  assert.equal(isLive({ ok: true, updated: 0 }, NOW), false);
  assert.deepEqual(
    [30_000, 5 * 60_000, 3 * 3_600_000, 50 * 3_600_000, -5000].map((d) => age(NOW - d, NOW)),
    ["just now", "5 min ago", "3 h ago", "2 d ago", "just now"],
  );
});

test("wrap", () => {
  const m = (s: string) => Array.from(s).length;
  assert.deepEqual(wrap("one two three", 7, 5, m), ["one two", "three"]);
  assert.deepEqual(wrap("one two three four five", 7, 2, m), ["one two", "three…"]);
  assert.deepEqual(wrap("abcdefghij", 4, 5, m), ["abcd", "efgh", "ij"]);
  for (const line of wrap("abcdefghij klm nop", 4, 2, m)) assert.ok(m(line) <= 4);
});

test("storage fallback, refresh and hidden tab", async () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: NOW });
  const flush = () => new Promise((r) => setImmediate(r));
  const store = new Map([["news", JSON.stringify(answer)]]);
  let onVisible = () => {};
  const doc = { hidden: false, addEventListener: (_: string, f: () => void) => (onVisible = f), removeEventListener() {} };
  let calls = 0;
  let reply: () => Response = () => {
    throw new Error("offline");
  };
  Object.assign(globalThis, {
    document: doc,
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
    fetch: async () => (calls++, reply()),
  });

  const stop = startNews();
  const stopSecond = startNews();
  await flush();
  assert.equal(calls, 1, "two users, one request");
  assert.deepEqual(getNews().items, [item], "stored headlines survive a failed request");
  assert.equal(isLive(getNews()), false);
  assert.equal(getNews().tried, true);

  reply = () => Response.json({ ...answer, updated: Date.now() });
  mock.timers.tick(REFRESH);
  await flush();
  assert.equal(calls, 2);
  assert.equal(isLive(getNews()), true);
  assert.equal(JSON.parse(store.get("news")!).updated, NOW + REFRESH);

  doc.hidden = true;
  onVisible();
  mock.timers.tick(3 * REFRESH);
  await flush();
  assert.equal(calls, 2, "no request while hidden");
  doc.hidden = false;
  onVisible();
  await flush();
  assert.equal(calls, 3, "overdue data is fetched at once");
  onVisible();
  await flush();
  assert.equal(calls, 3, "fresh data is not fetched again");

  reply = () => Response.json({ updated: 0, failed: ["x"], items: [] }, { status: 503 });
  mock.timers.tick(REFRESH);
  await flush();
  assert.equal(getNews().ok, false);
  assert.equal(getNews().items.length, 1);

  stop();
  stop();
  stopSecond();
  mock.timers.tick(REFRESH);
  await flush();
  assert.equal(calls, 4, "nothing after the last stop");
});

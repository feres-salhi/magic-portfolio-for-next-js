import assert from "node:assert/strict";
import { test } from "node:test";
import { FEEDS, merge, parseFeed, readNews } from "./feeds.mjs";

const feed = { source: "S", category: "AI", host: "example.com" };
const item = (title, link, date = "Fri, 25 Dec 2026 10:00:00 GMT") => `<item><title>${title}</title><link>${link}</link><pubDate>${date}</pubDate></item>`;
const now = Date.parse("2026-12-25T12:00:00Z");
const parse = (xml) => parseFeed(xml, feed, now);

test("reads plain, CDATA and doubly escaped titles as text", () => {
  const xml = item("<![CDATA[A & B]]>", "https://example.com/1") + item("Tom&amp;#8217;s &lt;b&gt;bug&lt;/b&gt;", "https://www.example.com/2");
  assert.deepEqual(parse(xml).map((i) => i.title), ["A & B", "Tom’s bug"]);
});
test("refuses links that are not https on the publisher's host", () => {
  for (const bad of ["http://example.com/a", "javascript:alert(1)", "https://evil.com/", "https://notexample.com/", "https://u:p@example.com/", "nope"])
    assert.equal(parse(item("x", bad)).length, 0, bad);
});
test("refuses DTDs, missing dates and dates in the future", () => {
  assert.throws(() => parse(`<!DOCTYPE x [<!ENTITY a "b">]>${item("x", "https://example.com/")}`));
  assert.equal(parse(item("x", "https://example.com/", "soon")).length, 0);
  assert.equal(parse(item("x", "https://example.com/", "Fri, 01 Jan 2027 10:00:00 GMT")).length, 0);
});
test("a DOCTYPE inside an article and a tag name in a headline are only text", () => {
  const xml = item("<![CDATA[Why <script> tags still <b>matter</b>]]>", "https://example.com/").replace("</item>", "<description><![CDATA[<!DOCTYPE html>]]></description></item>");
  assert.equal(parse(`<rss>${xml}</rss>`)[0].title, "Why <script> tags still matter");
});
test("merge sorts newest first and drops duplicates by link or title", () => {
  const i = (title, url, time) => ({ title, url, time });
  const out = merge([[i("One", "https://a/1?x=1", 1), i("Two!", "https://a/2", 3)], [i("one again", "https://a/1", 2), i("two", "https://b/9", 4)]]);
  assert.deepEqual(out.map((o) => o.time), [4, 2]);
});
test("one feed down keeps the rest; all down keeps the last headlines and their old time", async () => {
  const body = (f) => new Response(item(`From ${f}`, `https://www.${FEEDS.find((x) => x.url === f).host}/${encodeURIComponent(f)}`, new Date().toUTCString()));
  const some = await readNews(async (u) => (u === FEEDS[0].url ? new Response("", { status: 500 }) : body(u)));
  assert.equal(some.failed.length, 1);
  assert.equal(some.items.length, FEEDS.length - 1);
  const none = await readNews(async () => { throw new Error("down"); });
  assert.equal(none.failed.length, FEEDS.length);
  assert.equal(none.updated, some.updated);
  assert.deepEqual(none.items, some.items);
  const big = await readNews(async () => new Response("x".repeat(1_000_001)));
  assert.equal(big.failed.length, FEEDS.length);
});
test("hostile feeds of the maximum size are read in linear time", () => {
  const start = performance.now();
  for (const bit of ["<item>", "<item ", "<item><title>", "<", "<item><title><![CDATA[", "&amp;", "<item><title></item>"])
    assert.equal(parse(bit.repeat(1_000_000 / bit.length)).length, 0);
  assert.ok(performance.now() - start < 2000);
});

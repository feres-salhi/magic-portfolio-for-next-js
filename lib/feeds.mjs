// Reads the fixed list of news feeds. Everything in a feed is untrusted text.
export const FEEDS = [
  { source: "BleepingComputer", category: "Cybersecurity", url: "https://www.bleepingcomputer.com/feed/", host: "bleepingcomputer.com" },
  { source: "The Hacker News", category: "Cybersecurity", url: "https://feeds.feedburner.com/TheHackersNews", host: "thehackernews.com" },
  { source: "CISA", category: "Cybersecurity", url: "https://www.cisa.gov/cybersecurity-advisories/alerts.xml", host: "cisa.gov" },
  { source: "TechCrunch", category: "AI", url: "https://techcrunch.com/category/artificial-intelligence/feed/", host: "techcrunch.com" },
  { source: "TechCrunch", category: "Tech", url: "https://techcrunch.com/feed/", host: "techcrunch.com" },
  { source: "NIST", category: "IT", url: "https://www.nist.gov/news-events/information%20technology/rss.xml", host: "nist.gov" },
];
const TIMEOUT = 5000;
const MAX_BYTES = 1_000_000;
const PER_FEED = 6; // the same for all, so a busy source cannot push the others out

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s) =>
  s.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w{2,6}));/gi, (all, dec, hex, name) => {
    if (name) return NAMED[name.toLowerCase()] ?? all;
    const n = dec ? Number(dec) : Number.parseInt(hex, 16);
    return n > 31 && n < 0x110000 && (n < 0xd800 || n > 0xdfff) ? String.fromCodePoint(n) : "";
  });

/** Content of every <tag> element. One forward scan, so a hostile feed cannot make it backtrack. */
function* elements(xml, tag) {
  const open = new RegExp(`<${tag}(?=[\\s>])[^<>]*>`, "gi");
  const close = new RegExp(`</${tag}>`, "gi");
  for (let start; (start = open.exec(xml)); open.lastIndex = close.lastIndex) {
    close.lastIndex = open.lastIndex;
    const end = close.exec(xml);
    if (!end) return;
    yield xml.slice(open.lastIndex, end.index);
  }
}

/** Text of the first <tag>, without markup, control or direction-changing characters. */
function text(xml, tag) {
  const raw = (elements(xml, tag).next().value ?? "").trim().slice(0, 2000);
  const cdata = raw.startsWith("<![CDATA[") && raw.endsWith("]]>") && raw.slice(9, -3);
  // titles are often escaped twice, once for XML and once for HTML
  return decode(cdata || decode(raw))
    .replace(/<\/?(?:a|b|i|u|em|strong|span|code|sub|sup|p|br)(?:\s[^<>]*)?\/?>/gi, "")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * A deliberately small RSS reader: it never resolves entities or DTDs, so a feed cannot make it
 * read files, open connections or expand. Links must be https and on the publisher's own host.
 */
export function parseFeed(xml, feed, now = Date.now()) {
  if (/<!(DOCTYPE|ENTITY)/i.test(xml.split(/<(?:rss|channel|item)[\s>]/i, 1)[0])) throw new Error("DTD refused");
  const items = [];
  let examined = 0;
  for (const body of elements(xml, "item")) {
    if (++examined > 100) break;
    const title = text(body, "title").slice(0, 200);
    const time = Date.parse(text(body, "pubDate"));
    let url;
    try {
      url = new URL(text(body, "link"));
    } catch {
      continue;
    }
    const ours = url.hostname === feed.host || url.hostname.endsWith(`.${feed.host}`);
    if (!title || !ours || url.protocol !== "https:" || url.username || Number.isNaN(time) || time > now + 3_600_000) continue;
    items.push({ title, url: url.href, source: feed.source, category: feed.category, time });
    if (items.length === PER_FEED) break;
  }
  return items;
}

export function merge(lists) {
  const seen = new Set();
  return lists
    .flat()
    .sort((a, b) => b.time - a.time)
    .filter((i) => {
      const keys = [i.url.replace(/[?#].*/, ""), i.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()];
      if (keys.some((k) => seen.has(k))) return false;
      for (const k of keys) seen.add(k);
      return true;
    });
}

async function load(feed, get) {
  const res = await get(feed.url, {
    signal: AbortSignal.timeout(TIMEOUT), // covers the body too
    headers: { accept: "application/rss+xml, application/xml, text/xml", "user-agent": "Mozilla/5.0 (compatible; RSS reader)" },
  });
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
  const decoder = new TextDecoder();
  let size = 0;
  let xml = "";
  for await (const chunk of res.body) {
    size += chunk.byteLength;
    if (size > MAX_BYTES) throw new Error("feed too large");
    xml += decoder.decode(chunk, { stream: true });
  }
  const items = parseFeed(xml + decoder.decode(), feed);
  if (!items.length) throw new Error("no usable items");
  return items;
}

const good = new Map(); // last good items per feed, for as long as this process lives
let last = 0;

/** `updated` is when a feed last answered, so an old answer can never pass for a live one. */
export async function readNews(get = fetch) {
  const results = await Promise.allSettled(FEEDS.map((f) => load(f, get)));
  const failed = [];
  results.forEach((r, i) => {
    if (r.status === "fulfilled") good.set(FEEDS[i].url, r.value);
    else {
      failed.push(`${FEEDS[i].source} ${FEEDS[i].category}`);
      console.warn(`news: ${FEEDS[i].url}: ${r.reason?.message}`);
    }
  });
  if (failed.length < FEEDS.length) last = Date.now();
  return { updated: last, failed, items: merge([...good.values()]) };
}

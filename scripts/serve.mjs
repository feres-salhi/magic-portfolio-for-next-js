// Local preview of out/ with the headers and redirects from vercel.json, plus /api/news.
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { brotliCompressSync } from "node:zlib";
import { GET as news } from "../api/news.mjs";

const config = JSON.parse(readFileSync("vercel.json", "utf8"));
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2",
  ".pdf": "application/pdf", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8", ".glb": "model/gltf-binary",
  ".avif": "image/avif", ".gz": "application/octet-stream",
};
// the CDN compresses text; so does this
const packed = new Map();
const pack = (p, key = p + statSync(p).mtimeMs) => packed.get(key) ?? packed.set(key, brotliCompressSync(readFileSync(p))).get(key);
const file = (p) => existsSync(p) && statSync(p).isFile();

// stands in for the CDN: one answer is kept for the time the function asks for
let kept = { until: 0, status: 0, body: "" };
async function cachedNews() {
  if (Date.now() < kept.until) return kept;
  const r = await news();
  const age = Number(r.headers.get("vercel-cdn-cache-control").match(/max-age=(\d+)/)?.[1] ?? 0);
  kept = { until: Date.now() + age * 1000, status: r.status, body: await r.text() };
  return kept;
}

createServer(async (req, res) => {
  let path;
  try {
    path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  } catch {
    return res.writeHead(400).end("Bad request");
  }
  const moved = config.redirects.find((r) => new RegExp(`^${r.source.replace("/:path*", "(/.*)?")}$`).test(path));
  if (moved) return res.writeHead(308, { location: moved.destination }).end();
  for (const { source, headers } of config.headers) {
    if (new RegExp(`^${source}$`).test(path)) for (const { key, value } of headers) res.setHeader(key, value);
  }
  if (path === "/api/news") {
    const { status, body } = await cachedNews();
    return res.writeHead(status, { "content-type": "application/json" }).end(body);
  }
  const base = join("out", normalize(path));
  const found = [base, `${base}.html`, join(base, "index.html")].find(file);
  const target = found ?? join("out", "404.html");
  if (path.startsWith("/_next/static/")) res.setHeader("cache-control", "public, max-age=31536000, immutable");
  const br = /\.(html|js|css|json|svg|xml|txt)$/.test(target) && req.headers["accept-encoding"]?.includes("br");
  if (br) res.setHeader("content-encoding", "br");
  res.writeHead(found ? 200 : 404, { "content-type": types[extname(target)] ?? "application/octet-stream" });
  res.end(br ? pack(target) : readFileSync(target));
}).listen(process.env.PORT ?? 4310, () => console.log(`http://localhost:${process.env.PORT ?? 4310}`));

// Local preview of out/ with the headers and redirects from vercel.json.
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const config = JSON.parse(readFileSync("vercel.json", "utf8"));
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2",
  ".pdf": "application/pdf", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8", ".glb": "model/gltf-binary",
};
const file = (p) => existsSync(p) && statSync(p).isFile();

createServer((req, res) => {
  let path;
  try {
    path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  } catch {
    return res.writeHead(400).end("Bad request");
  }
  const moved = config.redirects.find((r) => new RegExp(`^${r.source.replace("/:path*", "(/.*)?")}$`).test(path));
  if (moved) return res.writeHead(308, { location: moved.destination }).end();
  for (const { key, value } of config.headers[0].headers) res.setHeader(key, value);
  const base = join("out", normalize(path));
  const found = [base, `${base}.html`, join(base, "index.html")].find(file);
  const target = found ?? join("out", "404.html");
  res.writeHead(found ? 200 : 404, { "content-type": types[extname(target)] ?? "application/octet-stream" });
  res.end(readFileSync(target));
}).listen(process.env.PORT ?? 4310, () => console.log(`http://localhost:${process.env.PORT ?? 4310}`));

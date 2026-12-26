// Adds a per-page CSP <meta> to the static export, allowing each inline script by its hash.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export function addCsp(html) {
  const hashes = new Set();
  for (const [, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/\ssrc=/.test(attrs) || attrs.includes("application/ld+json")) continue;
    hashes.add(`'sha256-${createHash("sha256").update(body).digest("base64")}'`);
  }
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'wasm-unsafe-eval' ${[...hashes].join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self' blob:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
  const charset = '<meta charSet="utf-8"/>';
  const at = html.indexOf(charset);
  // A <meta> policy only covers what follows it.
  if (at < 0 || /<(script|link|style)\b/.test(html.slice(0, at))) throw new Error("cannot place the CSP before the first resource");
  const end = at + charset.length;
  return `${html.slice(0, end)}<meta http-equiv="Content-Security-Policy" content="${policy}"/>${html.slice(end)}`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = readdirSync("out", { recursive: true });
  const pages = files.filter((f) => f.endsWith(".html"));
  // the inline script in layout.tsx asks for the 3D code early; only the finished build knows its file names
  const code = files.filter((f) => /chunks.*\.js$/.test(f) && /WebGLRenderer|__room/.test(readFileSync(join("out", f), "utf8"))).map((f) => `/${f.replaceAll("\\", "/")}`);
  // only the first one, in <head>: the copy in React's data has a fixed length
  if (!code.length) throw new Error("no 3D code in the build");
  for (const page of pages) {
    const file = join("out", page);
    writeFileSync(file, addCsp(readFileSync(file, "utf8").replace("__THREE__", code.join(" "))));
  }
  console.log(`CSP added to ${pages.length} pages`);
}

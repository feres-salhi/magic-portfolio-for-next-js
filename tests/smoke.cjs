// Browser smoke test against the built site. Needs `npm start` running and a real GPU (headed Chrome, off screen).
//   PLAYWRIGHT=<path to the playwright package> node tests/smoke.cjs      BASE=http://localhost:4310
// Not named *.test.* on purpose, so `npm test` stays browser-free. Exit code = number of failed checks.
const crypto = require("node:crypto");
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const BASE = process.env.BASE || "http://localhost:4310";

let failed = 0;
const check = (name, ok, got = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${ok ? "" : `  -> ${JSON.stringify(got)}`}`);
};

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: false, args: ["--window-position=-2400,0"] });
  const open = async (path = "/", { width = 1440, height = 900, init, route, ...ctx } = {}) => {
    const context = await browser.newContext({ viewport: { width, height }, ...ctx });
    if (init) await context.addInitScript(init);
    const page = await context.newPage();
    page.errors = [];
    page.foreign = [];
    page.on("pageerror", (e) => page.errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && page.errors.push(m.text()));
    page.on("request", (r) => !/^(blob|data):/.test(r.url()) && !r.url().startsWith(BASE) && page.foreign.push(r.url()));
    if (route) await page.route(route, (r) => r.fulfill({ status: 404, body: "" }));
    await page.goto(BASE + path);
    return page;
  };
  const ready = (p) => p.waitForSelector("canvas[data-ready]", { timeout: 20000 });
  const y = (p) => p.evaluate(() => Math.round(scrollY));
  const jump = async (p, id) => {
    await p.evaluate((id) => scrollTo({ top: document.getElementById(id).offsetTop + 2, behavior: "instant" }), id);
    await p.waitForTimeout(600);
  };

  // HTTP: redirects, 404, CV
  let p = await open("/about");
  for (const [url, want] of [["/blog", 308], ["/blog/x", 308], ["/gallery", 308], ["/nope", 404]]) {
    const r = await p.request.get(BASE + url, { maxRedirects: 0 });
    check(`${url} -> ${want}`, r.status() === want, r.status());
  }
  const cv = await (await p.request.get(`${BASE}/Fares_Salhi_CV.pdf`)).body();
  check("CV hash f1e5e599", crypto.createHash("sha256").update(cv).digest("hex").startsWith("f1e5e599"));
  await p.context().close();

  // every route: no errors (a CSP violation is one), no third party, one h1
  for (const path of ["/", "/about", "/work", "/work/agentwarden", "/work/cra-copilot"]) {
    p = await open(path);
    await p.waitForTimeout(1200);
    check(`${path} clean`, !p.errors.length && !p.foreign.length && (await p.locator("h1").count()) === 1, [...p.errors, ...p.foreign]);
    await p.context().close();
  }

  // 3D: nav, terminal, project window
  p = await open("/");
  await ready(p);
  await p.click('#tour a[href="#library"]');
  await p.waitForTimeout(2000);
  check("nav reaches library", await p.evaluate(() => Math.abs(document.getElementById("library").getBoundingClientRect().top) < 10));
  await p.mouse.move(700, 450);
  await p.mouse.wheel(0, -4000);
  await p.waitForTimeout(1200);
  const before = await y(p);
  await p.locator('#projects a[href="/work/agentwarden"]').click(); // not the arrival link: that one scrolls to the top first
  await p.waitForSelector("dialog[open]");
  await p.keyboard.press("Escape");
  await p.waitForTimeout(1500);
  check("closing the project window keeps the scroll position", Math.abs((await y(p)) - before) < 20, [before, await y(p)]);
  await jump(p, "skills");
  await p.waitForTimeout(3500);
  await p.fill("#terminal-input", '<img src=x onerror="window.pwn=1">');
  await p.press("#terminal-input", "Enter");
  check("terminal renders markup as text", await p.evaluate(() => !window.pwn && !document.querySelector(".output img")));
  // every remount must release its WebGL context
  await p.evaluate(() => (window.__old = document.querySelector("canvas").getContext("webgl2")));
  await p.click(".bar > .toText");
  await p.waitForTimeout(500);
  check("leaving 3D releases the WebGL context", await p.evaluate(() => window.__old.isContextLost()));
  await p.context().close();

  // keyboard focus must be visible
  p = await open("/");
  await ready(p);
  await p.locator('[data-screen="monitor"] a').first().focus();
  await p.waitForTimeout(1000);
  const opacity = await p.evaluate(() => Number(getComputedStyle(document.activeElement.closest(".screen")).opacity));
  check("focused project link is visible within 1 s", opacity > 0.9, opacity);
  await p.context().close();

  // phone: the view switch exists
  p = await open("/", { width: 390, height: 844 });
  await ready(p);
  await p.click(".menu"); // below 600 px the switch lives in the Tour menu
  check("390 px has a view switch", (await p.locator(".toText:visible").count()) === 1);
  await p.context().close();

  // fallbacks: the project list must stay readable
  for (const [name, opts] of [
    ["scripts fail to load", { route: "**/_next/static/**/*.js" }],
    ["room.glb 404", { route: "**/scene/room.glb" }],
    ["no JavaScript", { javaScriptEnabled: false }],
  ]) {
    p = await open("/#projects", opts);
    await p.waitForTimeout(4500);
    const seen = await p.evaluate(() => Number(getComputedStyle(document.querySelector('[data-screen="monitor"]')).opacity));
    check(`${name}: project list visible`, seen > 0.9, seen);
    await p.context().close();
  }

  await browser.close();
  console.log(`${failed} failed`);
  process.exit(failed);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

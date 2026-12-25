// Browser smoke test against the built site. Needs `npm start` running and a real GPU (headed Chrome, off screen).
//   PLAYWRIGHT=<path to the playwright package> node tests/smoke.cjs [group...]      BASE=http://localhost:4310
// Without arguments every group runs; named groups can run side by side. Exit code = number of failed checks.
// Not named *.test.* on purpose, so `npm test` stays browser-free.
const crypto = require("node:crypto");
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const BASE = process.env.BASE || "http://localhost:4310";

const SECTIONS = ["projects", "news", "skills", "contact", "about", "hardware", "library", "achievements", "board"];
const SIZES = [[1920, 1080], [1440, 900], [1024, 768], [768, 1024], [390, 844], [360, 800], [844, 390]];

let failed = 0;
const check = (name, ok, got = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${ok ? "" : `  -> ${JSON.stringify(got)}`}`);
};

let browser;
const open = async (path = "/", { width = 1440, height = 900, init, route, ...ctx } = {}) => {
  const context = await browser.newContext({ viewport: { width, height }, ...ctx });
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  page.errors = [];
  page.foreign = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && page.errors.push(`${m.text()} ${m.location().url}`));
  page.on("request", (r) => !/^(blob|data):/.test(r.url()) && !r.url().startsWith(BASE) && page.foreign.push(r.url()));
  if (route) await page.route(route, (r) => r.fulfill({ status: 404, body: "" }));
  await page.goto(BASE + path);
  return page;
};
const close = (p) => p.context().close();
const ready = (p) => p.waitForSelector("canvas[data-ready]", { timeout: 30000 });
const hash = (p) => p.evaluate(() => location.hash);
const scroll = (p) => p.evaluate(() => scrollY + scrollX);
const length = (p) => p.evaluate(() => history.length);
const back = (p) => p.locator(".back");
const settle = (p, ms = 2500) => p.waitForTimeout(ms);
/** A header link, through the menu when the screen is narrow. */
const header = async (p, id) => {
  if (await p.locator(".menu").isVisible()) await p.click(".menu");
  await p.click(`#tour a[href="#${id}"]`);
};
/** A room item as a keyboard user reaches it. Focusing it turns the camera: returns that view, the one to come back to. */
const item = async (p, name, turnMs = 0) => {
  const b = p.locator(".things button", { hasText: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) });
  await b.focus();
  await p.waitForTimeout(turnMs);
  const view = await pose(p);
  await p.keyboard.press("Enter");
  return view;
};
/** The camera as src/three reports it under ?debug; null when it does not. */
const pose = (p) =>
  p.evaluate(() => {
    const c = window.__room?.camera;
    return c ? [...c.position.toArray(), ...c.quaternion.toArray(), c.fov] : null;
  });

const groups = {
  async http() {
    const p = await open("/about");
    for (const [url, want] of [["/blog", 308], ["/blog/x", 308], ["/gallery", 308], ["/nope", 404]]) {
      const r = await p.request.get(BASE + url, { maxRedirects: 0 });
      check(`${url} -> ${want}`, r.status() === want, r.status());
    }
    const cv = await (await p.request.get(`${BASE}/Fares_Salhi_CV.pdf`)).body();
    check("CV hash f1e5e599", crypto.createHash("sha256").update(cv).digest("hex").startsWith("f1e5e599"));
    await close(p);
  },

  // every route: no errors (a CSP violation is one), no third party, one h1, SEO tags
  async pages() {
    for (const path of ["/", "/about", "/work", "/work/agentwarden", "/work/cra-copilot"]) {
      const p = await open(path);
      await settle(p, 1500);
      check(`${path} clean`, !p.errors.length && !p.foreign.length, [...p.errors, ...p.foreign]);
      const seo = await p.evaluate(() => ({
        h1: document.querySelectorAll("h1").length,
        title: document.title,
        description: document.querySelector('meta[name="description"]')?.content,
        canonical: document.querySelector('link[rel="canonical"]')?.href,
        og: document.querySelector('meta[property="og:image"]')?.content,
        csp: !!document.querySelector('meta[http-equiv="Content-Security-Policy"]'),
      }));
      check(`${path} one h1 and SEO tags`, seo.h1 === 1 && seo.title && seo.description && seo.canonical && seo.og && seo.csp, seo);
      await close(p);
    }
  },

  // history and hash
  async nav() {
    let p = await open("/");
    await ready(p);
    const start = await length(p);
    await header(p, "projects");
    await settle(p);
    check("entering adds one history entry", (await hash(p)) === "#projects" && (await length(p)) === start + 1, [await hash(p), await length(p)]);
    check("header marks the section", (await p.getAttribute('#tour a[href="#projects"]', "aria-current")) === "true");
    await header(p, "library");
    await settle(p);
    check("item to item replaces it", (await hash(p)) === "#library" && (await length(p)) === start + 1, [await hash(p), await length(p)]);
    await p.goBack();
    await settle(p);
    check("Back returns to the room", (await hash(p)) === "" && (await back(p).count()) === 0, await hash(p));
    await p.goForward();
    await settle(p);
    check("Forward returns to the item", (await hash(p)) === "#library" && (await back(p).isVisible()));
    await p.reload();
    await ready(p);
    await settle(p);
    check("refresh keeps the item", (await hash(p)) === "#library" && (await back(p).isVisible()), await hash(p));
    await close(p);

    for (const [from, want] of [["skills", "#skills"], ["award-bac", "#award-bac"]]) {
      p = await open(`/#${from}`);
      await ready(p);
      await settle(p);
      check(`direct link #${from}`, (await hash(p)) === want && (await back(p).isVisible()) && (await scroll(p)) === 0, await scroll(p));
      await back(p).click();
      await settle(p);
      check(`#${from}: Back to room without leaving the site`, (await hash(p)) === "" && p.url().startsWith(BASE));
      await close(p);
    }
    for (const h of ["tour", "nonsense", "arrival", "intro"]) {
      p = await open(`/#${h}`);
      await ready(p);
      await settle(p, 800);
      check(`#${h} means the room`, (await back(p).count()) === 0 && (await scroll(p)) === 0);
      await close(p);
    }
  },

  // every item: go there by keyboard, leave by each method, end where we started
  async items() {
    const p = await open("/?debug");
    await ready(p);
    await settle(p);
    const names = (await p.locator(".things button").allTextContents()).filter((n) => n !== "Bench lamp");
    check("a button for every item", names.length >= 20, names.length);
    if (!(await pose(p))) console.log("skip  exact camera return (no window.__room)");
    const methods = {
      "Back button": () => back(p).click(),
      Escape: () => p.keyboard.press("Escape"),
      "browser Back": () => p.goBack(),
    };
    const stuck = [];
    for (const [i, name] of names.entries()) {
      const [method, leave] = Object.entries(methods)[i % 3];
      const from = await item(p, name, 1600);
      await back(p).waitFor({ timeout: 5000 }).catch(() => stuck.push(`${name}: no Back button`));
      await p.waitForTimeout(1700);
      if ((await scroll(p)) !== 0) stuck.push(`${name}: page scrolled`);
      await leave();
      await p.waitForTimeout(1400);
      if ((await hash(p)) !== "" || (await back(p).count())) stuck.push(`${name}: ${method} did not leave`);
      const now = await pose(p);
      if (from && now && now.some((v, k) => Math.abs(v - from[k]) > 0.02)) stuck.push(`${name}: view not restored`);
    }
    check(`${names.length} items enter and leave`, !stuck.length, stuck);
    await item(p, "Projects");
    await settle(p, 1700);
    await p.mouse.move(30, 450);
    await p.mouse.wheel(0, 600);
    await settle(p, 1500);
    check("zooming out leaves", (await back(p).count()) === 0);
    const lamp = p.locator(".things button", { hasText: "Bench lamp" });
    const before = await lamp.getAttribute("aria-pressed");
    await lamp.focus();
    await p.keyboard.press("Enter");
    check("lamp switches without zooming", (await lamp.getAttribute("aria-pressed")) !== before && (await hash(p)) === "");
    check("items: clean", !p.errors.length, p.errors);
    await close(p);
  },

  // keyboard order, visible focus, names, captions
  async a11y() {
    const p = await open("/");
    await ready(p);
    await settle(p);
    await p.keyboard.press("Tab");
    const first = await p.evaluate(() => document.activeElement.textContent);
    check("first tab stop skips to the text view", first === "Skip to the text view", first);
    const reached = [];
    for (let i = 0; i < 70; i++) {
      await p.keyboard.press("Tab");
      reached.push(
        await p.evaluate(() => {
          const e = document.activeElement;
          return e === document.body || e.closest(".skip, .bar, .things, .controls, .back, .caption") ? null : e.outerHTML.slice(0, 80);
        }),
      );
    }
    check("no hidden text link takes focus", reached.every((r) => r === null), reached.filter(Boolean));
    await p.locator(".things button", { hasText: /^Library$/ }).focus();
    await p.keyboard.press("Shift+Tab");
    await p.keyboard.press("Tab");
    await p.waitForTimeout(600);
    const ring = await p.evaluate(() => {
      const t = document.querySelector(".tag");
      const r = t.getBoundingClientRect();
      return { hidden: t.hidden, ring: t.hasAttribute("data-ring"), text: t.textContent, w: r.width, h: r.height };
    });
    check("keyboard focus shows label and ring on the item", !ring.hidden && ring.ring && ring.text === "Library" && ring.w >= 44 && ring.h >= 44, ring);
    await p.keyboard.press("Enter");
    await settle(p);
    await p.keyboard.press("Escape");
    await settle(p);
    const active = await p.evaluate(() => document.activeElement.textContent);
    check("focus returns to the control that opened the item", active === "Library", active);
    const unnamed = await p.evaluate(() =>
      [...document.querySelectorAll("button, a[href], input")]
        .filter((e) => e.checkVisibility({ visibilityProperty: true }))
        .filter((e) => !(e.getAttribute("aria-label") || e.textContent.trim() || e.labels?.length))
        .map((e) => e.outerHTML.slice(0, 80)),
    );
    check("visible controls have names", !unnamed.length, unnamed);
    check("h1 and profile stay in the accessibility tree", await p.evaluate(() => ["h1", ".profile"].every((s) => getComputedStyle(document.querySelector(s)).visibility === "visible")));

    for (const [id, text, href] of [
      ["book-agentwarden", "AgentWarden", "/work/agentwarden"],
      ["award-google-cyber", "Google", "https://coursera.org/verify/professional-cert/G82BV3VI0JGJ"],
      ["hardware", "Hardware projects are still underway.", "/work/adsb-spoofing-detector"],
      ["board", "Open project", "/work/agentwarden"],
    ]) {
      await p.evaluate((id) => {
        history.pushState(null, "", `#${id}`);
        dispatchEvent(new PopStateEvent("popstate"));
      }, id);
      const c = p.locator(".caption");
      await c.waitFor();
      check(`${id} caption`, (await c.textContent()).includes(text) && (await c.locator(`a[href="${href}"]`).count()) === 1, await c.innerHTML());
    }
    await p.click(".caption button");
    await p.waitForSelector("dialog[open]");
    await settle(p, 500);
    await p.keyboard.press("Escape");
    await settle(p, 800);
    check("Escape closes the project window first", (await p.locator("dialog[open]").count()) === 0 && (await hash(p)) === "#board", await hash(p));
    await p.keyboard.press("Escape");
    await settle(p, 800);
    check("then returns to the room", (await p.locator(".caption").count()) === 0 && (await hash(p)) === "", await hash(p));
    check("a11y: clean", !p.errors.length, p.errors);
    await close(p);
  },

  // the docked screens: terminal, project window, notebook
  async screens() {
    const p = await open("/");
    await ready(p);
    await header(p, "skills");
    await p.waitForSelector('[data-screen="laptop"][data-docked]');
    await p.waitForFunction(() => document.activeElement?.id === "terminal-input", null, { timeout: 5000 }).catch(() => {});
    check("laptop: the input takes focus", await p.evaluate(() => document.activeElement.id === "terminal-input"));
    const view = await p.evaluate(() => window.__room?.camera?.quaternion.toArray() ?? null);
    await p.keyboard.type("aswd help");
    await p.keyboard.press("ArrowLeft");
    check("typing keeps the focus on the laptop", (await hash(p)) === "#skills" && JSON.stringify(view) === JSON.stringify(await p.evaluate(() => window.__room?.camera?.quaternion.toArray() ?? null)));
    await p.fill("#terminal-input", '<img src=x onerror="window.pwn=1">');
    await p.press("#terminal-input", "Enter");
    check("terminal renders markup as text", await p.evaluate(() => !window.pwn && !document.querySelector(".output img")));
    await p.fill("#terminal-input", "go library");
    await p.press("#terminal-input", "Enter");
    await settle(p);
    check("go library", (await hash(p)) === "#library");
    await header(p, "skills");
    await p.waitForSelector('[data-screen="laptop"][data-docked]');
    await p.press("#terminal-input", "Escape");
    await settle(p);
    check("Escape in the terminal leaves", (await hash(p)) === "");

    await header(p, "projects");
    await p.waitForSelector('[data-screen="monitor"][data-docked]');
    await p.click('[data-screen="monitor"] a[href="/work/agentwarden"]');
    await p.waitForSelector("dialog[open]");
    await p.goBack();
    await settle(p, 900);
    check("Back closes the window first", (await p.locator("dialog[open]").count()) === 0 && (await hash(p)) === "#projects", await hash(p));
    await p.goBack();
    await settle(p);
    check("then Back returns to the room", (await hash(p)) === "" && (await back(p).count()) === 0);

    await header(p, "about");
    await p.waitForSelector('[data-screen="notebook"][data-docked]');
    await settle(p, 600);
    const title = () => p.locator('[data-screen="notebook"] .turn p').textContent();
    check("notebook opens on About me", (await title()).startsWith("About me"), await title());
    await p.locator('[data-screen="notebook"]').press("ArrowRight");
    check("arrow keys turn pages", (await title()).startsWith("Work"), await title());
    await p.locator('[data-screen="notebook"] .turn button', { hasText: "Next" }).click();
    check("buttons turn pages", (await title()).startsWith("Education"), await title());

    await p.evaluate(() => (window.__old = document.querySelector("canvas").getContext("webgl2")));
    await p.keyboard.press("Escape");
    await p.click(".bar > .toText");
    await settle(p, 800);
    check("leaving 3D removes the canvas", (await p.locator("canvas").count()) === 0);
    check("screens: clean", !p.errors.length, p.errors);
    await close(p);
  },

  // full screen at every size: nothing scrolls, the header fits, small screens get the full view
  async sizes() {
    for (const [width, height] of SIZES) {
      const touch = width < 1000;
      const p = await open("/", { width, height, hasTouch: touch, isMobile: touch });
      await ready(p);
      await settle(p, 800);
      const fit = await p.evaluate(() => {
        const d = document.documentElement;
        const bar = [...document.querySelectorAll(".bar .brand, .bar .cv, .bar .toText, .bar .menu")].filter((e) => e.offsetParent);
        return {
          scroll: d.scrollHeight - innerHeight + d.scrollWidth - innerWidth,
          canvas: document.querySelector("canvas").getBoundingClientRect().height - innerHeight,
          outside: bar.filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5 || e.getBoundingClientRect().left < 0).map((e) => e.className),
          cut: [...document.querySelectorAll(".brand > span, .brand small")].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent),
          small: matchMedia("(pointer: coarse)").matches
            ? [...document.querySelectorAll(".controls button")].filter((e) => e.getBoundingClientRect().height < 43.5).length
            : 0,
        };
      });
      check(`${width}x${height}: full screen, header fits`, !fit.scroll && Math.abs(fit.canvas) < 2 && !fit.outside.length && !fit.cut.length && !fit.small, fit);
      for (const id of ["contact", "about"]) {
        await header(p, id);
        await p.waitForSelector(`[data-docked]`);
        await settle(p, 800);
        const box = await p.evaluate(() => {
          const e = document.querySelector("[data-docked]");
          const r = e.getBoundingClientRect();
          return { full: e.dataset.docked === "full", left: r.left, right: innerWidth - r.right, bottom: innerHeight - r.bottom, wide: e.scrollWidth - e.clientWidth };
        });
        const ok = !box.full || (Math.abs(box.left) < 1 && Math.abs(box.right) < 1 && box.bottom > -1 && box.wide <= 1);
        check(`${width}x${height}: ${id} screen${box.full ? " (full view)" : ""}`, ok && (await back(p).isVisible()) && (await scroll(p)) === 0, box);
        await back(p).click();
        await settle(p, 800);
      }
      await close(p);
    }
  },

  async text() {
    let p = await open("/", { init: "localStorage.setItem('view','text')" });
    await settle(p, 800);
    const ids = await p.evaluate(() => [...document.querySelectorAll("main [id]")].map((e) => e.id));
    const books = ["agentwarden", "cra-copilot", "elastic-siem-ai-soc-automation", "susie-ai-compliance-review", "adsb-spoofing-detector", "ai-jailbreak-lab", "ai-agent-permission-audit"];
    const awards = ["hacker-contest", "google-cyber", "futury", "gray-swan", "bac"];
    const missing = [...SECTIONS, ...books.map((b) => `book-${b}`), ...awards.map((a) => `award-${a}`)].filter((id) => !ids.includes(id));
    check("text view: an element for every item", !missing.length, missing);
    check("text view: scrolls, no canvas", await p.evaluate(() => document.documentElement.scrollHeight > innerHeight * 3 && !document.querySelector("canvas")));
    await header(p, "achievements");
    await settle(p, 1500);
    check("text view: header link scrolls there", await p.evaluate(() => Math.abs(document.getElementById("achievements").getBoundingClientRect().top - 64) < 40) && (await hash(p)) === "#achievements");
    await p.click(".bar > .to3d");
    await ready(p);
    await settle(p);
    check("to 3D keeps the item and the home picture", (await hash(p)) === "#achievements" && (await back(p).isVisible()) && (await p.evaluate(() => document.documentElement.dataset.poster === "home" && scrollY === 0)));
    await p.click(".bar > .toText");
    await settle(p, 800);
    check("to text shows the same section", await p.evaluate(() => Math.abs(document.getElementById("achievements").getBoundingClientRect().top) < 120));
    check("text view: clean", !p.errors.length, p.errors);
    await close(p);

    // fallbacks: the projects must stay readable
    for (const [name, opts] of [
      ["no WebGL2", { init: "const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return t==='webgl2'?null:g.call(this,t,...a)}" }],
      ["room.glb 404", { route: "**/scene/room.glb" }],
      ["no JavaScript", { javaScriptEnabled: false }],
    ]) {
      p = await open("/#projects", opts);
      await settle(p, 4500);
      const seen = await p.evaluate(() => {
        const e = document.querySelector('[data-screen="monitor"] a');
        return e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
      });
      check(`${name}: project list readable`, seen);
      if (name === "no WebGL2") {
        const order = await p.evaluate(() => {
          const poster = document.querySelector(".poster").getBoundingClientRect();
          return { height: poster.height, below: document.querySelector("#arrival").getBoundingClientRect().top + scrollY >= poster.bottom + scrollY - 1 };
        });
        check("no WebGL2: the picture sits above the text", order.height > 100 && order.below, order);
        check("no WebGL2: no 3D button, no errors", (await p.locator(".to3d:visible").count()) === 0 && !p.errors.length, p.errors);
      }
      await close(p);
    }
  },

  async motion() {
    const p = await open("/", { reducedMotion: "reduce" });
    await ready(p);
    check("reduced motion: home picture", (await p.evaluate(() => document.documentElement.dataset.poster)) === "home");
    await header(p, "contact");
    await p.waitForSelector('[data-screen="phone"][data-docked]');
    await p.keyboard.press("Escape");
    await settle(p);
    check("reduced motion: enter and leave", (await hash(p)) === "" && !p.errors.length, p.errors);
    await close(p);
  },
};

(async () => {
  const names = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(groups);
  browser = await chromium.launch({ channel: "chrome", headless: false, args: ["--window-position=-2400,0"] });
  for (const name of names) {
    console.log(`-- ${name}`);
    const t = Date.now();
    await groups[name]().catch((e) => check(`${name} ran to the end`, false, e.message.split("\n")[0]));
    console.log(`   ${Math.round((Date.now() - t) / 1000)} s`);
  }
  await browser.close();
  console.log(`${failed} failed`);
  process.exit(failed);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

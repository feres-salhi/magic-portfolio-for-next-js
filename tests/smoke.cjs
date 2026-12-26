// Browser smoke test against the built site. Needs `npm start` running and a real GPU (headed Chrome, off screen).
//   PLAYWRIGHT=<path to the playwright package> node tests/smoke.cjs [group...]      BASE=http://localhost:4310
// Without arguments every group runs; named groups can run side by side. Exit code = number of failed checks.
// Not named *.test.* on purpose, so `npm test` stays browser-free.
const crypto = require("node:crypto");
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const BASE = process.env.BASE || "http://localhost:4310";
const SHOTS = process.env.SHOTS || require("node:os").tmpdir();

const SECTIONS = ["projects", "news", "skills", "contact", "about", "hardware", "library", "achievements", "board"];
const SIZES = [[1920, 1080], [1440, 900], [1024, 768], [768, 1024], [390, 844], [360, 800], [844, 390]];

let failed = 0;
const check = (name, ok, got = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${ok ? "" : `  -> ${JSON.stringify(got)}`}`);
};

let browser;
const open = async (path = "/", { width = 1440, height = 900, init, route, delay, ...ctx } = {}) => {
  const context = await browser.newContext({ viewport: { width, height }, ...ctx });
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  page.errors = [];
  page.foreign = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && page.errors.push(`${m.text()} ${m.location().url}`));
  page.on("request", (r) => !/^(blob|data):/.test(r.url()) && !r.url().startsWith(BASE) && page.foreign.push(r.url()));
  if (route) await page.route(route, (r) => (delay ? settle(page, delay).then(() => r.continue()) : r.fulfill({ status: 404, body: "" })));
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

// every item left in every way, back to the very same view; in three parts that can run side by side
const exits = async (part) => {
  const p = await open("/?debug", { init: () => sessionStorage.setItem("intro", "1") });
  await ready(p);
  await settle(p, 1200);
  // look a little to the side first, so that "home" is not the answer by accident
  await p.keyboard.down("ArrowRight");
  await p.waitForTimeout(150);
  await p.keyboard.up("ArrowRight");
  await settle(p, 1200);
  const from = await pose(p);
  const ways = {
    "Back button": () => back(p).click(),
    Escape: () => p.keyboard.press("Escape"),
    "browser Back": () => p.goBack(),
    wheel: async () => { await p.mouse.move(720, 880); await p.mouse.wheel(0, 600); },
    "empty click": async () => {
      // a point of the room with no item under it
      const at = await p.evaluate(() => {
        const c = document.querySelector("canvas.room");
        for (let y = 80; y < innerHeight - 8; y += 12)
          for (let x = 8; x < innerWidth; x += 12) {
            if (document.elementFromPoint(x, y) !== c) continue;
            c.dispatchEvent(new PointerEvent("pointermove", { clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", bubbles: true }));
            const r = window.__room.rectOfItem(location.hash.slice(1));
            const outside = !r || x < r.left - 30 || x > r.right + 30 || y < r.top - 30 || y > r.bottom + 30;
            if (c.style.cursor === "default" && outside) return [x, y];
          }
        return null;
      });
      if (!at) return p.keyboard.press("Escape").then(() => "none");
      await p.mouse.click(...at);
    },
  };
  const ids = await p.evaluate(() => [...document.querySelectorAll('main [id]')].map((e) => e.id).filter((id) => window.__room.rectOfItem(id) || /^(book|award|holo)-/.test(id)));
  const all = [...new Set([...SECTIONS, ...ids.filter((i) => /^(book|award|holo)-/.test(i))])];
  const mine = all.filter((_, i) => i % 3 === part);
  const wrong = [];
  const noEmpty = [];
  for (const id of mine)
    for (const [name, leave] of Object.entries(ways)) {
      await p.evaluate((i) => { const a = document.createElement("a"); a.href = `#${i}`; history.pushState({ item: i, pushed: true }, "", a.href); dispatchEvent(new PopStateEvent("popstate")); }, id);
      await p.waitForFunction(() => window.__room.state().mode === "focused", null, { timeout: 5000 }).catch(() => wrong.push(`${id}: did not arrive`));
      if ((await leave()) === "none") noEmpty.push(id);
      const ok = await p.waitForFunction(() => window.__room.state().mode === "free", null, { timeout: 4000 }).then(() => true, () => false);
      await p.waitForTimeout(80);
      if (!ok || (await hash(p)) !== "") {
        wrong.push(`${id}: ${name} did not leave`);
        await p.keyboard.press("Escape");
        await settle(p, 1500);
      }
      else if (!same(from, await pose(p))) wrong.push(`${id}: ${name} came back to another view`);
    }
  check(`${mine.length} of ${all.length} items x ${Object.keys(ways).length} exits return to the exact view`, all.length === 26 && !wrong.length, { n: all.length, wrong });
  if (noEmpty.length) console.log(`note  no empty spot beside: ${noEmpty.join(", ")} (left with Escape)`);
  check("exits: clean", !p.errors.length, p.errors);
  await close(p);
};
const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);

// one click, then no input at all: two full loops in real time, words and scene always in the same step; four at once
const loops = async (part) => {
  const list = await open("/?debug");
  const slugs = await list.evaluate(() => [...document.querySelectorAll("details.story")].map((d) => d.id));
  await close(list);
  await Promise.all(
    slugs.filter((_, i) => i % 2 === part).map(async (id) => {
      const p = await open("/?debug", { width: 900, height: 600, init: () => sessionStorage.setItem("intro", "1") });
      await ready(p);
      await settle(p, 1000);
      const r = await p.evaluate((i) => { const b = window.__room.rectOfItem(i); return [(b.left + b.right) / 2, b.bottom - 14]; }, id);
      await p.mouse.click(...r);
      await p.waitForFunction(() => window.__room.holo.progress() > 0, null, { timeout: 6000 });
      const got = await p.evaluate(async () => {
        const n = document.querySelectorAll(".dots button").length;
        const first = document.querySelector(".holo").dataset.step;
        const order = [];
        let wrong = 0;
        let frames = 0;
        const end = performance.now() + 400000;
        while (performance.now() < end) {
          await new Promise((next) => requestAnimationFrame(next));
          frames++;
          const words = document.querySelector(".holo")?.dataset.step;
          if (words !== window.__room.holo.shown()) wrong++;
          if (order.at(-1) !== words) order.push(words);
          if (order.length > 2 * n) break;
        }
        return { n, loops: order.filter((x) => x === first).length - 1, wrong, frames, order: order.length, regular: order.every((x, i) => x === order[i % n]) };
      });
      check(`${id}: two full loops without input`, got.loops === 2 && got.regular && !got.wrong, got);
      check(`${id}: clean`, !p.errors.length, p.errors);
      await close(p);
    }),
  );
};

/**
 * What a visitor can really read in `root`: every text that is laid out, painted, opaque, not cut away and not covered by
 * something else. Text that only exists in the page does not count. `lost` lists what should be readable and is not.
 */
const readable = (p, root) =>
  p.evaluate((sel) => {
    const box = document.querySelector(sel);
    const got = { chars: 0, lost: [], small: [], text: "" };
    if (!box) return { ...got, lost: [`no ${sel}`] };
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const text = walk.currentNode.data.trim();
      const el = walk.currentNode.parentElement;
      if (!text || el.closest("noscript, script, style, .sr, .turn [aria-live], [hidden]")) continue;
      // other pages of the notebook and other parts that are switched off on purpose
      let off = false;
      let opacity = 1;
      for (let e = el; e; e = e.parentElement) {
        const s = getComputedStyle(e);
        if (s.display === "none" && e !== box && box.contains(e)) off = true;
        opacity *= +s.opacity;
      }
      if (off) continue;
      const name = text.slice(0, 40);
      if (!el.checkVisibility({ contentVisibilityAuto: true, opacityProperty: true, visibilityProperty: true })) { got.lost.push(`hidden: ${name}`); continue; }
      if (opacity < 0.4) { got.lost.push(`opacity ${opacity.toFixed(2)}: ${name}`); continue; }
      const range = document.createRange();
      range.selectNodeContents(walk.currentNode);
      let rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
      if (!rects.length) { got.lost.push(`no size: ${name}`); continue; }
      const inView = (r) => r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1;
      if (!rects.every(inView) || !hits(rects[0], el)) {
        // it may wait below in a list that scrolls; text that cannot be scrolled to is lost
        el.scrollIntoView({ block: "center", behavior: "instant" });
        rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
      }
      const first = rects[0];
      if (!inView(first)) got.lost.push(`outside: ${name}`);
      else if (!hits(first, el)) got.lost.push(`covered: ${name}`);
      else {
        got.chars += text.length;
        got.text += `${text} `;
        if (parseFloat(getComputedStyle(el).fontSize) < 10.5) got.small.push(name);
      }
    }
    function hits(r, el) {
      const [x, y] = [r.left + Math.min(r.width / 2, 40), r.top + r.height / 2];
      // text that lets the mouse through cannot be hit; it is judged by the rest
      if (getComputedStyle(el).pointerEvents === "none") return true;
      const top = document.elementFromPoint(x, y);
      return !!top && (top === el || el.contains(top) || top.contains(el));
    }
    for (const e of [box, ...box.querySelectorAll("*")]) if (e.scrollTop) e.scrollTop = 0;
    return got;
  }, root);

// every item of the room, opened: its real text is on the screen, in both views; SHOTS gets a picture of each
const visible = async (width, height) => {
  const touch = width < 1000;
  const size = `${width}x${height}`;
  const p = await open("/?debug", { width, height, hasTouch: touch, isMobile: touch, init: () => sessionStorage.setItem("intro", "1") });
  await ready(p);
  await settle(p, 1000);
  const ids = await p.evaluate(() => [...document.querySelectorAll("main [id]")].map((e) => e.id).filter((id) => /^(book|award|holo)-/.test(id)));
  // the least one must be able to read, so that an empty paper can never pass
  const want = { projects: [".monitor", 150], news: [".news", 300], skills: [".terminal", 60], contact: [".phone", 80], about: [".notebook", 60], default: [".caption", 25] };
  const report = async (name, root, least) => {
    const r = await readable(p, root);
    check(`${size} ${name}: ${r.chars} characters readable`, r.chars >= least && !r.lost.length && !r.small.length, { chars: r.chars, lost: r.lost.slice(0, 5), small: r.small.slice(0, 5) });
    await p.screenshot({ path: `${SHOTS}/visible-${size}-${name.replace(/[^\w-]+/g, "-")}.jpg`, type: "jpeg", quality: 82 });
    return r;
  };
  for (const id of [...SECTIONS, ...ids]) {
    await p.evaluate((i) => { location.hash = i; }, id);
    await p.waitForFunction((i) => window.__room.state().focus === i && window.__room.state().mode === "focused", id, { timeout: 6000 }).catch(() => {});
    if (id.startsWith("holo-")) {
      await p.waitForFunction(() => window.__room.holo.progress() > 0, null, { timeout: 8000 }).catch(() => {});
      await p.waitForTimeout(700); // the words fade in
      const n = await p.locator(".dots button").count();
      const lost = [];
      for (let i = 0; i < n; i++) {
        await p.evaluate((k) => window.__room.holo.seek(k, 0.5), i);
        await p.waitForTimeout(60);
        const r = await readable(p, ".holo .say");
        if (r.chars < 40 || r.lost.length) lost.push([i + 1, r.chars, r.lost]);
        if (i === 1) await p.screenshot({ path: `${SHOTS}/visible-${size}-${id}.jpg`, type: "jpeg", quality: 82 });
      }
      check(`${size} ${id}: the words of all ${n} steps are readable`, n > 3 && !lost.length, lost);
      continue;
    }
    await p.waitForTimeout(700);
    const [root, least] = want[id] ?? want.default;
    if (id !== "about") { await report(id, root, least); continue; }
    let all = "";
    for (let k = 1; k < 9; k++) {
      all += (await report(`notebook ${k}`, ".notebook .book", 20)).text;
      check(`${size} notebook ${k}: Back to room stays visible`, await back(p).isVisible());
      if (width >= 1200) {
        const over = await p.evaluate(() => [...document.querySelectorAll(".page[data-current] .ink")].map((e) => e.scrollHeight - e.clientHeight));
        check(`${size} notebook ${k}: nothing to scroll`, over.every((o) => o <= 0), over);
      }
      const next = p.locator(".notebook .turn button").last();
      if ((await next.getAttribute("aria-disabled")) === "true") break;
      await next.click();
      await p.waitForTimeout(900);
    }
    const parts = ["Darmstadt, Germany", "I study computer science", "My focus is", "Folivora Solutions", "Hacker Contest", "INSAT", "German (C1)", "@faresaisec", "All projects"].filter((t) => !all.includes(t));
    check(`${size} notebook: every page was readable once`, !parts.length, parts);
  }
  await p.keyboard.press("Escape");

  // the text view: each main section, and nothing styled as one that is not
  await p.evaluate(() => localStorage.setItem("view", "text"));
  await p.goto(BASE + "/");
  await settle(p, 1000);
  await p.evaluate(() => document.querySelectorAll("details.story").forEach((d) => { d.open = true; }));
  for (const id of await p.evaluate(() => [...document.querySelectorAll("main > section")].map((e) => e.id))) {
    const r = await readable(p, `#${id}`);
    check(`${size} text view, ${id}: ${r.chars} characters readable`, r.chars > 60 && !r.lost.length, { chars: r.chars, lost: r.lost.slice(0, 5) });
    await p.locator(`#${id}`).screenshot({ path: `${SHOTS}/visible-${size}-text-${id}.jpg`, type: "jpeg", quality: 82 });
  }
  const about = await p.evaluate(() => {
    const r = (s) => document.querySelector(`#about ${s}`).getBoundingClientRect();
    const [face, words] = [r(".portrait"), r(".me > div")];
    return {
      nested: document.querySelectorAll("main section section").length,
      paper: document.querySelector(".notebook").getClientRects().length,
      headings: [...document.querySelectorAll("#about :is(h2, h3)")].filter((h) => h.checkVisibility()).length,
      beside: words.left > face.right && Math.abs(words.top - face.top) < 12,
      below: words.top > face.bottom && words.top - face.bottom < 40,
      twice: [...document.querySelectorAll("main > section")].filter((s) => { const h = [...s.querySelectorAll("h2, .menubar span, .who")].filter((e) => e.checkVisibility()).map((e) => e.textContent); return h.length > 1; }).map((s) => s.id),
    };
  });
  check(`${size} text view: About is one clean section`, !about.nested && !about.paper && about.headings === 1 && (width < 600 ? about.below : about.beside) && !about.twice.length, about);
  check(`${size} visible: clean`, !p.errors.length, p.errors);
  await close(p);
};

const groups = {
  visible1: () => visible(1920, 1080),
  visible2: () => visible(1440, 900),
  visible3: () => visible(390, 844),
  loops1: () => loops(0),
  loops2: () => loops(1),
  exits1: () => exits(0),
  exits2: () => exits(1),
  exits3: () => exits(2),

  // the hologram: bait, projection, words and scene in step, controls, ways out, memory
  async holo() {
    const p = await open("/?debug", { init: () => sessionStorage.setItem("intro", "1") });
    await ready(p);
    await settle(p, 1200);
    const slugs = await p.evaluate(() => [...document.querySelectorAll("details.story")].map((d) => d.id));
    check("eight holograms", slugs.length === 8, slugs);
    check("one level of text only", (await p.locator("text=/^(Simple|Technical)$/").count()) === 0);
    const box = (id) => p.evaluate((i) => { const r = window.__room.rectOfItem(i); return r && [r.left, r.top, r.right, r.bottom]; }, id);
    const memory = () => p.evaluate(() => ({ ...window.__room.info().memory, live: window.__room.holo.live() }));
    const before = await memory();
    for (const id of slugs) {
      const r = await box(id);
      check(`${id} is in the first view`, r && r[0] >= 0 && r[2] <= 1440 && r[1] >= 64 && r[3] <= 900, r);
      const [x, y] = [(r[0] + r[2]) / 2, r[3] - 25];
      await p.mouse.move(x, y);
      await p.waitForTimeout(700);
      const tag = await p.evaluate(() => { const t = document.querySelector(".tag"); return t.hidden ? "" : t.textContent; });
      check(`${id} shows its label`, !!tag && !tag.startsWith("Hologram"), tag);
      const from = await pose(p);
      await p.mouse.click(x, y);
      const t = Date.now();
      await p.waitForFunction(() => window.__room.holo.progress() > 0, null, { timeout: 6000 });
      check(`${id} stands within 3.5 s`, Date.now() - t < 3500, Date.now() - t);
      check(`${id} has its own address`, (await hash(p)) === `#${id}`, await hash(p));

      // through the whole loop quickly: jump close to each step's end and let the clock pass it
      const loop = await p.evaluate(async () => {
        const frame = () => new Promise((r) => requestAnimationFrame(r));
        const shown = () => document.querySelector(".holo").dataset.step;
        const n = document.querySelectorAll(".dots button").length;
        const wrong = [];
        const seen = [];
        for (let i = 0; i < n; i++) {
          window.__room.holo.seek(i, 0.96);
          const old = shown();
          for (let k = 0; k < 90; k++) {
            await frame();
            const [scene, words] = [window.__room.holo.shown(), shown()];
            const dot = [...document.querySelectorAll(".dots button")].findIndex((b) => b.ariaCurrent === "step");
            if (scene !== words || dot !== [i, (i + 1) % n].find((x) => x === dot)) wrong.push([i, scene, words, dot]);
            if (k > 1 && words !== old) break;
          }
          seen.push(shown());
        }
        return { n, wrong, seen: new Set(seen).size };
      });
      check(`${id}: words and scene change in the same frame, ${loop.n} steps and back to the first`, !loop.wrong.length && loop.seen === loop.n, loop);

      const step = () => p.getAttribute(".holo", "data-step");
      await p.evaluate(() => window.__room.holo.seek(2, 0.3));
      const third = await step();
      await p.click('.keys button[aria-label="Pause"]');
      const held = await p.evaluate(() => window.__room.holo.progress());
      await p.waitForTimeout(400);
      check(`${id}: pause holds the clock`, held === (await p.evaluate(() => window.__room.holo.progress())));
      await p.keyboard.press("ArrowRight");
      const fourth = await step();
      await p.keyboard.press("ArrowLeft");
      check(`${id}: arrow keys change the step`, fourth !== third && (await step()) === third, [third, fourth]);
      await p.evaluate(() => document.activeElement.blur());
      await p.keyboard.press("Space");
      check(`${id}: Space plays on`, (await p.locator('.keys button[aria-label="Pause"]').count()) === 1);
      // a drag turns the scene and must not leave it
      await p.mouse.move(800, 450);
      await p.mouse.down();
      await p.mouse.move(900, 430, { steps: 5 });
      await p.mouse.up();
      await p.waitForTimeout(300);
      check(`${id}: a drag does not leave`, (await hash(p)) === `#${id}`);
      await p.mouse.click(860, 450);
      await p.waitForTimeout(300);
      check(`${id}: a click on the scene does not leave`, (await hash(p)) === `#${id}`);
      await back(p).click();
      await p.waitForFunction(() => window.__room.state().mode === "free", null, { timeout: 4000 });
      await p.waitForTimeout(150);
      check(`${id}: back to the exact view`, same(from, await pose(p)));
    }
    await p.mouse.move(20, 880);
    const visit = async (id) => {
      await p.evaluate((i) => { location.hash = i; }, id);
      await p.waitForFunction(() => window.__room.holo.progress() > 0, null, { timeout: 6000 });
      await p.keyboard.press("Escape");
      await p.waitForFunction(() => window.__room.state().mode === "free" && !window.__room.holo.live(), null, { timeout: 5000 });
    };
    for (const id of slugs) await visit(id);
    // some of the room is drawn, and so uploaded, for the first time on the way; a hologram has far more parts than 12
    const once = await memory();
    for (const id of slugs) await visit(id);
    const twice = await memory();
    check("closing frees the memory", once.live === 0 && twice.geometries === once.geometries && twice.textures === once.textures && once.geometries <= before.geometries + 12, { before, once, twice });

    await p.goto(`${BASE}/?debug#${slugs[0]}`);
    await p.reload();
    await ready(p);
    await p.waitForFunction(() => window.__room.holo.progress() > 0, null, { timeout: 8000 });
    check("a direct link opens the hologram", await p.locator(".holo").isVisible());
    check("holo: clean", !p.errors.length && !p.foreign.length, [...p.errors, ...p.foreign]);
    await close(p);

    const still = await open(`/?debug#${slugs[0]}`, { reducedMotion: "reduce" });
    await ready(still);
    await still.waitForSelector(".holo");
    await settle(still, 1500);
    const picture = () => still.evaluate(() => [window.__room.holo.shown(), document.querySelector(".holo").dataset.step, window.__room.holo.progress(), window.__room.frames]);
    const a = await picture();
    await still.waitForTimeout(600);
    const b = await picture();
    check("reduced motion: plays by itself, with Pause", b[2] > a[2] && b[3] > a[3] && a[0] === a[1] && (await still.locator('.keys button[aria-label="Pause"]').count()) === 1, [a, b]);
    await close(still);

    const text = await open(`/#${slugs[0]}`, { init: () => localStorage.setItem("view", "text") });
    await settle(text, 800);
    const story = await text.evaluate((id) => { const d = document.getElementById(id); return { open: d.open, steps: d.querySelectorAll("li").length }; }, slugs[0]);
    check("text view: the whole story as page text", story.open && story.steps >= 6, story);
    await close(text);
  },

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

    for (const [from, want] of [["skills", "#skills"], ["award-google-cyber", "#award-google-cyber"]]) {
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
    // the lamp and the flags switch in place
    const names = (await p.locator(".things button:not([data-flag])").allTextContents()).filter((n) => n !== "Bench lamp");
    check("a button for every item", names.length === 26, names.length);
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
    check("notebook opens on the portrait and About me", (await title()).startsWith("Portrait and About me"), await title());
    const room = await p.evaluate(() => { const r = document.querySelector(".notebook").getBoundingClientRect(); return [r.left, innerWidth - r.right, r.width / innerWidth]; });
    check("the room stays visible beside the book", room[0] > 100 && room[1] > 100 && room[2] > 0.6, room);
    await p.locator('[data-screen="notebook"]').press("ArrowRight");
    check("arrow keys turn pages", (await title()).startsWith("Work and Education"), await title());
    await p.waitForTimeout(250);
    const paper = await p.evaluate(() => [...document.querySelectorAll('.page:is([data-role="lift"], [data-role="land"])')].map((e) => getComputedStyle(e).transform));
    check("the paper really turns", paper.length === 2 && paper.every((t) => t.startsWith("matrix3d")), paper);
    await p.locator('[data-screen="notebook"] .turn button', { hasText: "Next" }).click();
    check("buttons turn pages", (await title()).startsWith("Languages and @faresaisec"), await title());
    await settle(p, 900);
    const edge = async (side) => { const r = await p.locator(`.edge[data-side="${side}"]`).boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + 60); };
    await edge("left");
    await settle(p, 900);
    check("a click on the page edge turns back", (await title()).startsWith("Work and Education"), await title());
    await edge("right");
    check("a click on the other edge turns on", (await title()).startsWith("Languages and @faresaisec"), await title());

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
    const awards = ["hacker-contest", "google-cyber"];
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

    // a slow room says so, and stops saying so
    p = await open("/", { route: "**/scene/room.*", delay: 2500 });
    await settle(p, 1600);
    const slow = await p.locator(".loading").isVisible();
    await ready(p);
    check("loading message while the room is slow", slow && !(await p.locator(".loading").isVisible()));
    await close(p);

    // fallbacks: the projects must stay readable
    for (const [name, opts] of [
      ["no WebGL2", { init: "const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return t==='webgl2'?null:g.call(this,t,...a)}" }],
      ["room file 404", { route: "**/scene/room.*" }],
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
        const spots = await p.evaluate(() => [...document.querySelectorAll(".poster a")].filter((a) => a.checkVisibility()).map((a) => { const r = a.getBoundingClientRect(); return { id: a.hash.slice(1), name: a.ariaLabel, w: r.width, h: r.height }; }));
        check("no WebGL2: the things in the picture are links", spots.filter((x) => x.id.startsWith("holo-")).length === 8 && spots.every((x) => x.name && x.w >= 24 && x.h >= 24), spots);
        check("no WebGL2: no 3D button, no errors", (await p.locator(".to3d:visible").count()) === 0 && !p.errors.length, p.errors);
      }
      await close(p);
    }
  },

  // the hint, the flags, the sound switch, and contrast of the small print
  async extras() {
    const spy = "window.__audio=[];const A=window.AudioContext;window.AudioContext=class extends A{constructor(){super();window.__audio.push(this)}}";
    let p = await open("/?debug", { init: spy });
    await ready(p);
    const hint = p.locator(".hint:not([data-gone]) p");
    await hint.waitFor({ timeout: 8000 }).catch(() => {});
    check("hint on the first visit, as a status", (await hint.textContent().catch(() => "")) === "Drag to look around. Click anything." && (await p.getAttribute(".hint", "role")) === "status");
    check("flag counter hidden before the first find", (await p.locator(".flags .count").count()) === 0 && (await p.locator(".things button[data-flag]").count()) === 3);
    await p.mouse.click(700, 120);
    await settle(p, 800);
    check("hint leaves after a click", (await hint.count()) === 0);
    check("no audio before the switch is pressed", (await p.evaluate(() => window.__audio.length)) === 0);
    const sound = p.locator('button[aria-label="Sound"]');
    check("sound starts off", (await sound.getAttribute("aria-pressed")) === "false");
    await sound.click();
    await settle(p, 800);
    check("sound on: one running context", (await sound.getAttribute("aria-pressed")) === "true" && (await p.evaluate(() => window.__audio.length === 1 && window.__audio[0].state === "running")));
    await sound.click();
    await settle(p, 500);
    check("sound off: context closed", (await p.evaluate(() => window.__audio[0].state)) === "closed");

    const flag = (i) => p.locator(".things button[data-flag]").nth(i);
    for (let i = 0; i < 3; i++) {
      await flag(i).focus();
      await settle(p, 1200);
      await p.keyboard.press("Enter");
      await settle(p, 300);
      const notice = await p.locator('.flags [role="status"]').textContent();
      if (i === 2) check("the last flag says so", notice.includes("All 3 flags found"), notice);
      check(`flag ${i + 1} found by keyboard`, /Captured flag\{[a-z_]+\}/.test(notice) && (await p.textContent(".flags .count")) === `Flags ${i + 1} of 3` && (await hash(p)) === "", notice);
    }
    // and with the pointer, on the object itself
    let clicked = 0;
    for (let i = 0; i < 3; i++) {
      await flag(i).focus();
      await settle(p, 1300);
      const at = await p.evaluate((id) => window.__room.rectOfItem(id)?.toJSON(), `flag-${i + 1}`);
      await p.evaluate(() => document.activeElement.blur());
      await settle(p, 200);
      if (!at) continue;
      await p.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
      await settle(p, 400);
      if ((await p.locator('.flags [role="status"]').textContent()).includes(["deny_by_default", "keep_the_evidence", "check_the_input"][i])) clicked++;
    }
    check("each flag can be clicked in the room", clicked === 3 && (await hash(p)) === "", clicked);
    check("end note in the terminal", (await p.locator(".output").textContent()).includes("All 3 flags found"));
    await p.reload();
    await ready(p);
    await settle(p, 1500);
    check("flags are remembered, the hint is not repeated", (await p.textContent(".flags .count")) === "Flags 3 of 3" && (await hint.count()) === 0);
    await header(p, "skills");
    await p.waitForSelector('[data-screen="laptop"][data-docked]');
    await p.fill("#terminal-input", "flags");
    await p.press("#terminal-input", "Enter");
    check("terminal lists the flags", (await p.locator(".output").textContent()).includes("flag{keep_the_evidence}"));
    check("extras: clean", !p.errors.length, p.errors);
    await close(p);

    p = await open("/", { init: "localStorage.setItem('flags','{\"x\":1}')" });
    await ready(p);
    await settle(p, 800);
    check("bad stored flags are ignored", (await p.locator(".flags .count").count()) === 0 && !p.errors.length, p.errors);
    await close(p);
    p = await open("/#library");
    await ready(p);
    await settle(p, 1500);
    check("no hint on a direct item link", (await p.locator(".hint p").count()) === 0);
    await close(p);

    for (const [width, height] of [[1440, 900], [390, 844], [844, 390], [360, 800]]) {
      const touch = width < 1000;
      p = await open("/?debug", { width, height, hasTouch: touch, isMobile: touch, init: "localStorage.setItem('flags','[\"flag-1\"]')" });
      await ready(p);
      await p.locator(".hint:not([data-gone]) p").waitFor({ timeout: 8000 }).catch(() => {});
      await settle(p, 600);
      const free = await p.evaluate(() => {
        const rect = (e) => e.getBoundingClientRect();
        const hit = (a, b) => a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const hint = rect(document.querySelector(".hint p"));
        const controls = [...document.querySelectorAll(".controls button")].map(rect);
        return {
          covers: ["projects", "news"].filter((id) => hit(hint, window.__room.rectOfItem(id))),
          onControls: controls.some((c) => hit(c, hint)),
          outside: controls.some((c) => c.left < 0 || c.right > innerWidth),
          rows: new Set(controls.map((c) => Math.round(c.top))).size,
        };
      });
      check(`${width}x${height}: hint clear of monitor and news, controls in one row`, !free.covers.length && !free.onControls && !free.outside && free.rows === 1, free);
      await p.screenshot({ path: `${SHOTS}/${width}x${height}-extras.png` }).catch(() => {});
      for (const id of ["book-cra-copilot", "award-google-cyber", "hardware", "board", "projects", "contact"]) {
        await p.evaluate((id) => {
          history.pushState(null, "", `?debug#${id}`);
          dispatchEvent(new PopStateEvent("popstate"));
        }, id);
        await settle(p, 2600);
        const overlap = await p.evaluate((id) => {
          const rect = (s) => document.querySelector(s)?.getBoundingClientRect();
          const hit = (a, b) => a && b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
          const back = rect(".back");
          const docked = document.querySelector('[data-docked]:not([data-docked="full"])')?.getBoundingClientRect();
          const caption = rect(".caption");
          return {
            backOnScreen: !!hit(back, docked),
            captionOnControls: [...document.querySelectorAll(".controls button")].some((c) => hit(caption, c.getBoundingClientRect())),
            captionOnBack: !!hit(caption, back),
          };
        }, id);
        check(`${width}x${height} ${id}: Back and caption collide with nothing`, !Object.values(overlap).some(Boolean), overlap);
      }
      await close(p);
    }
  },

  // computed contrast of the small print: at least 4.5 to 1
  async contrast() {
    const measure = (p, root) =>
      p.evaluate((root) => {
        const rgb = (s) => s.match(/[\d.]+/g).map(Number);
        const lum = (c) => c.slice(0, 3).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
        const behind = (e) => {
          for (; e; e = e.parentElement) {
            const c = rgb(getComputedStyle(e).backgroundColor);
            if ((c[3] ?? 1) > 0.99) return c;
          }
          return [16, 26, 46];
        };
        const texts = [...document.querySelectorAll(`${root}, ${root} *`)].filter(
          (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.checkVisibility({ visibilityProperty: true }) && !e.closest('[aria-disabled="true"], .sr'),
        );
        const low = [];
        for (const e of texts) {
          const [a, b] = [lum(rgb(getComputedStyle(e).color)), lum(behind(e))].sort((x, y) => y - x);
          const ratio = (a + 0.05) / (b + 0.05);
          if (ratio < 4.5) low.push(`${e.textContent.trim().slice(0, 30)}: ${ratio.toFixed(2)}`);
        }
        return { count: texts.length, low };
      }, root);
    const p = await open("/", { init: "localStorage.setItem('flags','[\"flag-1\"]')" });
    await ready(p);
    const report = async (name, root) => {
      const r = await measure(p, root);
      check(`contrast ${name} (${r.count} texts)`, r.count > 0 && !r.low.length, r.low);
    };
    await report("header", ".bar");
    await report("hint and counter", ".hint, .flags");
    await header(p, "news");
    await p.waitForSelector('[data-screen="news"][data-docked]');
    await settle(p, 1000);
    await report("news list", '[data-screen="news"]');
    await header(p, "about");
    await p.waitForSelector('[data-screen="notebook"][data-docked]');
    for (let i = 0; i < 3; i++) {
      await settle(p, 900);
      await report(`notebook spread ${i + 1}`, '[data-screen="notebook"]');
      if (i < 2) await p.locator('[data-screen="notebook"] .turn button', { hasText: "Next" }).click();
    }
    for (const id of ["book-cra-copilot", "award-google-cyber", "board"]) {
      await p.evaluate((id) => {
        history.pushState(null, "", `#${id}`);
        dispatchEvent(new PopStateEvent("popstate"));
      }, id);
      await p.locator(".caption").waitFor();
      await report(`caption ${id}`, ".caption");
    }
    await close(p);
  },

  // the camera: exact return from every exit, interruption, full turns, touch, sizes in the home view
  async camera() {
    let p = await open("/?debug", { init: () => sessionStorage.setItem("intro", "1") });
    await ready(p);
    await settle(p, 1200);
    const box = (id) => p.evaluate((i) => { const r = window.__room.rectOfItem(i); return r && { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }; }, id);
    const monitor = await box("projects");
    check("monitor at least 20% of the width at 1440x900", monitor.w >= 288, monitor.w);

    const from = await pose(p);

    // change the goal in mid-flight, twice: no step in position, no sudden change of speed
    const path = await p.evaluate(async () => {
      const out = [];
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      let on = true;
      const f = (t) => { const { position: a, quaternion: q } = window.__room.camera; out.push([t, a.x, a.y, a.z, q.x, q.y, q.z, q.w]); if (on) requestAnimationFrame(f); };
      requestAnimationFrame(f);
      const go = (id) => document.querySelector(`#tour a[href="#${id}"]`).click();
      go("projects"); await wait(600); go("achievements"); await wait(700); go("library"); await wait(500);
      document.querySelector(".back").click(); await wait(1800);
      on = false;
      return out;
    });
    let step = 0, jerk = 0, last = 0;
    for (let i = 1; i < path.length; i++) {
      const dt = Math.max(path[i][0] - path[i - 1][0], 8) / 1000;
      const d = Math.hypot(path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2], path[i][3] - path[i - 1][3]);
      step = Math.max(step, d);
      if (i > 1) jerk = Math.max(jerk, Math.abs(d / dt - last));
      last = d / dt;
    }
    check("interrupted flights have no jump", step < 0.15 && jerk < 2.5, { largestStep: step, largestSpeedChange: jerk });
    check("and end at the exact view", same(from, await pose(p)), [from, await pose(p)]);

    // all the way round, by key, buttons and mouse
    const yaw = () => p.evaluate(() => window.__room.state().yaw);
    let y0 = await yaw();
    await p.keyboard.down("ArrowLeft");
    const keyed = await p.waitForFunction((y) => Math.abs(window.__room.state().yaw - y) > 2 * Math.PI, y0, { timeout: 15000 }).then(() => true, () => false);
    await p.keyboard.up("ArrowLeft");
    check("keyboard turns 360 degrees", keyed);
    await settle(p, 800);
    y0 = await yaw();
    for (let i = 0; i < 8; i++) { await p.click('button[aria-label="Turn right"]'); await p.waitForTimeout(700); }
    check("buttons turn 360 degrees", Math.abs((await yaw()) - y0) > 2 * Math.PI - 0.05, (await yaw()) - y0);
    y0 = await yaw();
    for (let i = 0; i < 9 && Math.abs((await yaw()) - y0) < 2 * Math.PI; i++) {
      await p.mouse.move(1300, 500); await p.mouse.down(); await p.mouse.move(100, 500, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(500);
    }
    check("mouse turns 360 degrees, and a drag opens nothing", Math.abs((await yaw()) - y0) > 2 * Math.PI && (await hash(p)) === "", (await yaw()) - y0);
    await settle(p, 1500);
    const rest = await pose(p);
    await settle(p, 800);
    check("the view stays where it was left", same(rest, await pose(p)));
    for (const k of ["KeyW", "KeyS"]) { await p.keyboard.down(k); await p.waitForTimeout(5000); await p.keyboard.up(k); }
    const at = await p.evaluate(() => window.__room.camera.position.toArray());
    check("walking stays inside the room", Math.abs(at[0]) < 2.5 && at[2] > -1.5 && at[2] < 2.5, at);
    check("Ctrl and wheel is left to the browser", await p.evaluate(() => document.querySelector("canvas.room").dispatchEvent(new WheelEvent("wheel", { ctrlKey: true, deltaY: 100, cancelable: true, bubbles: true }))));

    // typing in the terminal
    await p.click('button[aria-label="Reset view"]');
    await header(p, "skills");
    await settle(p, 2300);
    const held = await pose(p);
    await p.keyboard.type("wasd WASD", { delay: 60 });
    await p.keyboard.press("ArrowLeft");
    await p.keyboard.press("ArrowUp");
    await settle(p, 600);
    check("typing in the terminal never moves the camera", same(held, await pose(p)));

    // the wall right beside the phone is empty space, although the phone is easy to hit from afar
    await header(p, "contact");
    await settle(p, 2300);
    const phoneBox = await p.locator('[data-screen="phone"]').boundingBox();
    await p.mouse.click(phoneBox.x - 60, phoneBox.y + 100);
    await settle(p, 1500);
    check("a click beside the phone leaves", (await hash(p)) === "", await hash(p));

    await header(p, "projects");
    await settle(p, 2300);
    await p.mouse.move(720, 450);
    await p.mouse.wheel(0, 600);
    await settle(p, 1500);
    check("the wheel over the open monitor zooms out", (await hash(p)) === "", await hash(p));

    // a real mouse click on the things of the home view
    await p.keyboard.press("Escape");
    await settle(p, 1500);
    const missed = [];
    for (const id of ["projects", "news", "skills", "contact", "about"]) {
      const b = await box(id);
      await p.mouse.click(b.x, b.y);
      await settle(p, 1900);
      if ((await hash(p)) !== `#${id}`) missed.push([id, await hash(p)]);
      await p.keyboard.press("Escape");
      await settle(p, 1400);
    }
    check("a mouse click on each thing opens it", !missed.length, missed);
    check("camera: clean", !p.errors.length, p.errors);

    // leaving and entering the 3D view again must not pile up memory
    const memory = () => p.evaluate(() => { const { geometries, textures } = window.__room.info().memory; return [geometries, textures]; });
    const first = await memory();
    for (let i = 0; i < 4; i++) { await p.click(".view.toText"); await p.waitForTimeout(300); await p.click(".view.to3d"); await ready(p); await p.waitForTimeout(2500); }
    const later = await memory();
    check("four restarts use no more memory", later[0] <= first[0] && later[1] <= first[1] + 2, [first, later]);
    check("restarts: clean", !p.errors.length, p.errors);
    await close(p);

    // fingers
    p = await open("/?debug", { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2, init: () => sessionStorage.setItem("intro", "1") });
    await ready(p);
    await settle(p, 1200);
    const cdp = await p.context().newCDPSession(p);
    const touch = (type, ...points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
    const swipe = async (x0, x1, y = 300) => {
      await touch("touchStart", [x0, y]);
      for (let i = 1; i <= 8; i++) { await touch("touchMove", [x0 + ((x1 - x0) * i) / 8, y]); await p.waitForTimeout(16); }
      await touch("touchEnd");
    };
    y0 = await yaw();
    for (let i = 0; i < 24 && Math.abs((await yaw()) - y0) < 2 * Math.PI; i++) { await swipe(360, 30); await p.waitForTimeout(350); }
    check("one finger turns 360 degrees, and opens nothing", Math.abs((await yaw()) - y0) > 2 * Math.PI && (await hash(p)) === "" && (await scroll(p)) === 0, (await yaw()) - y0);
    await p.tap('button[aria-label="Reset view"]');
    await settle(p, 1500);
    const home = await pose(p);
    const small = await p.evaluate(() => ["projects", "news", "skills", "contact", "about"].map((id) => [id, window.__room.rectOfItem(id)]).filter(([, r]) => !r).map(([id]) => id));
    check("390x844: every item of the desk is in view", !small.length, small);
    for (const id of ["contact", "news"]) {
      const b = await box(id);
      await p.touchscreen.tap(b.x + (id === "contact" ? 15 : 0), b.y); // 15 px beside the narrow phone still counts
      await settle(p, 2300);
      check(`tap opens ${id}`, (await hash(p)) === `#${id}`, await hash(p));
      if (id === "contact") {
        await touch("touchStart", [60, 700], [330, 700]);
        for (let i = 1; i <= 8; i++) { await touch("touchMove", [60 + i * 14, 700], [330 - i * 14, 700]); await p.waitForTimeout(16); }
        await touch("touchEnd");
      } else await p.tap(".back");
      await settle(p, 1800);
      check(`${id === "contact" ? "pinching out" : "Back to room"} returns to the exact view`, (await hash(p)) === "" && same(home, await pose(p)), await hash(p));
    }
    await header(p, "about");
    await p.waitForSelector(".notebook[data-docked]");
    await settle(p, 1000);
    const where = () => p.locator(".notebook .turn p").textContent();
    await swipe(330, 60, 400);
    const turned = await where();
    await settle(p, 900);
    await swipe(60, 330, 400);
    check("a swipe turns one page, and back again", turned.startsWith("About me, page 2") && (await where()).startsWith("Portrait, page 1"), [turned, await where()]);
    check("touch: clean", !p.errors.length, p.errors);
    await close(p);
  },

  // the news screen in the room, with real and with made-up answers from /api/news
  async news() {
    const shown = (p) => p.evaluate(() => {
      let found = null;
      window.__room.scene.traverse((o) => { if (o.name === "news-live" && o.visible && o.material.map?.userData.headline !== undefined && (!found || o.renderOrder > found.order)) found = { ...o.material.map.userData, order: o.renderOrder }; });
      return found;
    });
    const start = async (options) => {
      const p = await open("/?debug", { init: () => sessionStorage.setItem("intro", "1"), ...options });
      return p;
    };
    let p = await start();
    await ready(p);
    await settle(p, 3000);
    const real = await (await p.request.get(`${BASE}/api/news`)).json();
    const newest = Math.max(...real.items.map((i) => i.time));
    check("real headlines, newest under two days old", real.items.length > 5 && Date.now() - newest < 2 * 86_400_000, new Date(newest));
    const one = await shown(p);
    check("headline at least 20 px at 1440x900", one?.headline >= 20, one);
    check("LIVE, and a headline from the feed", one?.live && real.items.some((i) => i.title === one.title), one);
    const shot = async () => { const r = await p.evaluate(() => { const b = window.__room.rectOfItem("news"); return { x: b.x, y: b.y + b.height * 0.86, width: b.width, height: b.height * 0.1 }; }); return (await p.screenshot({ clip: r })).toString("base64"); };
    const a = await shot(); await p.waitForTimeout(400);
    check("ticker moves", a !== (await shot()));
    const t0 = Date.now();
    await p.waitForFunction((t) => { let now = null; window.__room.scene.traverse((o) => { if (o.name === "news-live" && o.renderOrder === 2) now = o.material.map.userData.title; }); return now && now !== t; }, one.title, { timeout: 9000 }).catch(() => {});
    const two = await shown(p);
    check("headline changes within 8 s", two.title !== one.title, Date.now() - t0);
    await p.click(".controls .newsPause");
    await p.waitForTimeout(300);
    const b = await shot(); await p.waitForTimeout(600);
    check("pause stops the ticker", b === (await shot()));
    await header(p, "news");
    await settle(p);
    const links = await p.$$eval('[data-screen="news"] li a', (l) => l.map((x) => [x.href, x.target, x.rel]));
    check("list: https links, new tab, noopener noreferrer", links.length > 5 && links.every(([h, t, r]) => h.startsWith("https://") && t === "_blank" && /noopener/.test(r) && /noreferrer/.test(r)), links.slice(0, 3));
    const [tab] = await Promise.all([p.context().waitForEvent("page"), p.click('[data-screen="news"] li a')]);
    check("a click opens the article in a new tab", (await hash(p)) === "#news" && !!tab);
    await tab.close();
    check("news: clean", !p.errors.length && !p.foreign.length, [p.errors, p.foreign]);
    await close(p);

    p = await start({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await ready(p);
    await settle(p, 3000);
    const phone = await shown(p);
    check("headline at least 13 px at 390x844", phone?.headline >= 13, phone);
    await header(p, "news"); await settle(p); await p.tap(".back"); await settle(p, 2500);
    check("and again after zooming out", (await shown(p))?.headline >= 13, await shown(p));
    await close(p);

    // refresh without a reload, on a clock we control
    const answer = (title, extra = {}) => ({ updated: Date.now(), failed: [], items: [{ title, url: "https://example.org/a", source: "Test", category: "IT", time: Date.now() - 60000 }], ...extra });
    let calls = 0;
    let body = answer("First");
    let status = 200;
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await context.route("**/api/news", (r) => { calls++; return r.fulfill({ status, json: body }); });
    p = await context.newPage();
    p.errors = [];
    p.on("pageerror", (e) => p.errors.push(e.message));
    await p.clock.install();
    await p.goto(`${BASE}/?debug`);
    const until = async (test) => { for (let i = 0; i < 60; i++) { await p.clock.runFor(500); const s = await shown(p).catch(() => null); if (s && test(s)) return true; await new Promise((r) => setTimeout(r, 50)); } return false; };
    check("shows the first answer", await until((s) => s.title === "First"));
    body = answer("<img src=x onerror=alert(1)> Second", { failed: ["https://feed.example"] });
    await p.clock.fastForward(10 * 60_000 + 1000);
    check("new headlines after 10 minutes, one feed down, still LIVE", (await until((s) => /Second$/.test(s.title) && s.live)) && calls === 2, [calls, await shown(p)]);
    check("markup in a headline stays text", (await p.locator('[data-screen="news"] img').count()) === 0 && (await p.locator('[data-screen="news"] li a').first().textContent()).includes("<img"));
    status = 503;
    await p.clock.fastForward(10 * 60_000 + 1000);
    check("all feeds down: last headline stays, without LIVE", (await until((s) => /Second$/.test(s.title) && !s.live)) && calls >= 3, [calls, await shown(p)]);
    check("news states: no errors", !p.errors.length, p.errors);
    await context.close();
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

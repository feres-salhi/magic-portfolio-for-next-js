// Takes the pictures shown before the 3D room is live, from the room itself, and writes posters.css (their size on the
// page) and posters.json (their names, and where each thing is, for browsers without 3D).
//   PLAYWRIGHT=<playwright package> SHARP=<sharp package> node poster.cjs     (needs `npm start`)
// The camera shows tan(half angle) T = min(tan 40, max(tan(fov / 2), width / (2 * distance * aspect))) (poseFov in math.ts),
// so a picture reaching from -reach to +reach lies over it at height = reach / T of the viewport.
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const sharp = require(process.env.SHARP || "sharp");
const path = require("path");
const fs = require("fs");
const { createHash } = require("crypto");
const root = path.join(__dirname, "../../public");
const { poses } = require(path.join(root, "../src/three/scene.json"));
const tan = (deg) => Math.tan((deg * Math.PI) / 180);

(async () => {
  const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--enable-gpu"], headless: true });
  const shoot = async (pose, w, h, reach, t0) => {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await page.addInitScript(() => sessionStorage.setItem("intro", "1")); // no opening shot
    await page.goto("http://localhost:4310/?debug");
    await page.waitForSelector("canvas[data-ready]", { timeout: 60000 });
    await page.waitForTimeout(1500);
    await page.addStyleTag({ content: "body *:not(.room, :has(.room)) { visibility: hidden !important } .room { visibility: visible !important; opacity: 1 !important }" });
    await page.evaluate(
      ([name, zoom]) => {
        // a headline in a still picture would be old news under a "Live" label
        window.__room.scene.traverse((o) => { if (o.name === "news-live" || /^flag_/.test(o.name)) o.traverse((m) => m.layers.disableAll()); });
        window.__room.camera.zoom = zoom;
        window.__room.setPose(name);
      },
      [pose, t0 / reach],
    );
    await page.waitForTimeout(1500);
    const png = await page.screenshot();
    const spots = await page.evaluate(
      ([w, h]) =>
        Object.fromEntries(
          [...document.querySelectorAll("main [id]")].flatMap(({ id }) => {
            const r = window.__room.rectOfItem(id);
            const box = r && [r.x / w, r.y / h, r.width / w, r.height / h].map((v) => +(v * 100).toFixed(1));
            return box && box[0] >= 0 && box[1] >= 0 && box[0] + box[2] <= 100 && box[1] + box[3] <= 100 ? [[id, box]] : [];
          }),
        ),
      [w, h],
    );
    await page.close();
    return { png, spots };
  };
  const files = {};
  const spots = {};
  const css = {};
  for (const f of fs.readdirSync(path.join(root, "scene"))) if (f.startsWith("poster-")) fs.rmSync(path.join(root, "scene", f));
  for (const [side, aspect, reach, height] of [["landscape", 1.75, 0.72, 1150], ["portrait", 0.5, 0.84, 1700]]) {
    for (const name of ["home", "start"]) {
      const { position: p, target: t, fov, width } = poses[name][side];
      const t0 = tan(fov / 2);
      const c = width / (2 * Math.hypot(...p.map((v, i) => v - t[i])));
      const w = Math.round(height * aspect);
      const shown = Math.min(tan(40), Math.max(t0, c / aspect)); // what the live camera shows at this window size
      const shot = await shoot(name, w, height, reach, shown);
      const data = await sharp(shot.png).webp({ quality: 78, effort: 6 }).toBuffer();
      const file = `poster-${name}-${side}.${createHash("sha256").update(data).digest("hex").slice(0, 8)}.webp`;
      fs.writeFileSync(path.join(root, "scene", file), data);
      files[`${name}-${side}`] = file;
      if (name === "home") spots[side] = shot.spots;
      css[`${name}-${side}`] = `--poster: url(/scene/${file}); --k0: ${(reach / tan(40)).toFixed(4)}; --k1: ${(reach / t0).toFixed(4)}; --k2: ${(reach / c).toFixed(4)};`;
      console.log(file, Math.round(data.length / 1024), "kB", Object.keys(shot.spots).length, "things");
    }
  }
  await sharp((await shoot("home", 1200, 630, 1, 1)).png).jpeg({ quality: 86, mozjpeg: true }).toFile(path.join(root, "images/og/workspace.jpg"));
  fs.writeFileSync(path.join(root, "../src/content/posters.json"), `${JSON.stringify({ files, spots }, null, 1)}\n`);
  fs.writeFileSync(
    path.join(root, "../src/app/posters.css"),
    `/* written by pipeline/room/poster.cjs */
.poster { ${css["home-landscape"]} aspect-ratio: 1.75; background: var(--midnight) var(--poster) center / auto max(calc(var(--k0) * 100dvh), min(calc(var(--k1) * 100dvh), calc(var(--k2) * 100dvw))) no-repeat; }
:root[data-poster="start"]:not([data-nogl]) .poster { ${css["start-landscape"]} }
.poster .portrait { display: none; }
@media (max-aspect-ratio: 4/5) {
  .poster { ${css["home-portrait"]} aspect-ratio: 0.5; }
  :root[data-poster="start"]:not([data-nogl]) .poster { ${css["start-portrait"]} }
  .poster .portrait { display: block; }
  .poster .landscape { display: none; }
}
`,
  );
  await browser.close();
})();

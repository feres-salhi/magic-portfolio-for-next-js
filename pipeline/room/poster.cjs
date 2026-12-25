// Takes the pictures shown before the 3D room is live, from the room itself, and prints the CSS factors.
//   PLAYWRIGHT=<playwright package> SHARP=<sharp package> node poster.cjs     (needs `npm start`)
// The camera shows tan(half angle) T = min(tan 40, max(tan(fov / 2), width / (2 * distance * aspect))) (poseFov in math.ts),
// so a picture reaching from -reach to +reach lies over it at height = reach / T of the viewport.
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const sharp = require(process.env.SHARP || "sharp");
const path = require("path");
const root = path.join(__dirname, "../../public");
const { poses } = require(path.join(root, "scene/anchors.json"));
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
    await page.close();
    return png;
  };
  for (const [side, aspect, reach, height] of [["landscape", 1.75, 0.72, 1150], ["portrait", 0.5, 0.84, 1700]]) {
    for (const name of ["home", "start"]) {
      const { position: p, target: t, fov, width } = poses[name][side];
      const t0 = tan(fov / 2);
      const c = width / (2 * Math.hypot(...p.map((v, i) => v - t[i])));
      const w = Math.round(height * aspect);
      const shown = Math.min(tan(40), Math.max(t0, c / aspect)); // what the live camera shows at this window size
      await sharp(await shoot(name, w, height, reach, shown)).webp({ quality: 80, effort: 6 }).toFile(path.join(root, `scene/poster-${name}-${side}.webp`));
      console.log(name, side, `--k0: ${(reach / tan(40)).toFixed(4)}; --k1: ${(reach / t0).toFixed(4)}; --k2: ${(reach / c).toFixed(4)};`);
    }
  }
  await sharp(await shoot("home", 1200, 630, 1, 1)).jpeg({ quality: 86, mozjpeg: true }).toFile(path.join(root, "images/og/workspace.jpg"));
  await browser.close();
})();

// Turns the Blender output into public/scene.
//   TOOLS=<node_modules with sharp and @gltf-transform/cli> node pack.mjs <bake dir>
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = process.argv[2];
const out = path.join(here, "../../public/scene");
const sharp = createRequire(path.join(process.env.TOOLS, "x.js"))("sharp");
mkdirSync(out, { recursive: true });

const atlases = {};
for (const a of ["room", "desk", "side", "print", "wall"]) {
  atlases[a] = JSON.parse(readFileSync(path.join(src, `${a}.json`), "utf8"));
  for (const group of ["base", "lamp"]) {
    const png = path.join(src, `${a}-${group}.png`);
    const file = path.join(out, `${a}-${group}.webp`);
    if (!atlases[a][group] || !existsSync(png)) {
      rmSync(file, { force: true });
      continue;
    }
    const img = sharp(png).resize(group === "lamp" ? 1024 : 2048, null, { withoutEnlargement: true });
    // the dark ceiling shows blocks at 90
    await img.webp({ quality: a === "room" && group === "base" ? 95 : 90, effort: 6, smartSubsample: true }).toFile(file);
    // laptops swap this in once the room is visible (sharpen in load.ts)
    if (group === "base" && (await sharp(png).metadata()).width > 2048) {
      atlases[a].fine = true;
      await sharp(png).webp({ quality: 90, effort: 6, smartSubsample: true }).toFile(path.join(out, `${a}-base-4096.webp`));
    }
  }
}
const poses = JSON.parse(readFileSync(path.join(here, "poses.json"), "utf8"));
writeFileSync(path.join(out, "anchors.json"), JSON.stringify({ poses, atlases, walk: { x: [-1.1, 1.35], z: [-0.3, 1.85] } }));

const cli = path.join(process.env.TOOLS, "@gltf-transform/cli/bin/cli.js");
execFileSync(process.execPath, [cli, "meshopt", path.join(src, "raw.glb"), path.join(out, "room.glb"), "--level", "medium", "--quantize-texcoord", "14"], { stdio: "inherit" });
for (const f of readdirSync(out)) console.log(f, Math.round(statSync(path.join(out, f)).size / 1024), "kB");

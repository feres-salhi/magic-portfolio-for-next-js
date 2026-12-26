// Turns the Blender output into public/scene and src/three/scene.json (the list of files, poses and light scales).
//   TOOLS=<node_modules with sharp, meshoptimizer and @gltf-transform> node pack.mjs <bake dir>
// Every file carries a hash of its content in its name, so browsers may keep it for a year (vercel.json).
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = process.argv[2];
const out = path.join(here, "../../public/scene");
const need = createRequire(path.join(process.env.TOOLS, "x.js"));
const load = (name) => import(pathToFileURL(need.resolve(name)).href);
const sharp = need("sharp");
const { NodeIO } = await load("@gltf-transform/core");
const { ALL_EXTENSIONS } = await load("@gltf-transform/extensions");
const { compactPrimitive, meshopt, simplifyPrimitive, textureCompress, weldPrimitive } = await load("@gltf-transform/functions");
const { MeshoptEncoder, MeshoptSimplifier } = await load("meshoptimizer");
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);

mkdirSync(out, { recursive: true });
for (const f of readdirSync(out)) if (!f.startsWith("poster-")) rmSync(path.join(out, f));
const put = (name, ext, data) => {
  const file = `${name}.${createHash("sha256").update(data).digest("hex").slice(0, 8)}.${ext}`;
  writeFileSync(path.join(out, file), data);
  console.log(file, Math.round(data.length / 1024), "kB");
  return file;
};

const NAMES = ["room", "desk", "side", "print", "wall"];
const packed = await Promise.all(NAMES.map(async (a) => {
  const { base, lamp } = JSON.parse(readFileSync(path.join(src, `${a}.json`), "utf8"));
  const png = path.join(src, `${a}-base.png`);
  const shrink = async (file, size, quality) => sharp(file).resize(size, null, { withoutEnlargement: true }).removeAlpha().avif({ quality, effort: 5, chromaSubsampling: "4:4:4" }).toBuffer();
  // s: phones and slow lines first; m: the normal size; l: laptops swap it in when nothing moves
  const files = { s: put(`${a}-s`, "avif", await shrink(png, 1024, 58)), m: put(`${a}-m`, "avif", await shrink(png, 2048, a === "room" ? 62 : 55)) };
  if ((await sharp(png).metadata()).width > 2048) files.l = put(`${a}-l`, "avif", await shrink(png, 4096, 55));
  const light = path.join(src, `${a}-lamp.png`);
  if (lamp && existsSync(light)) files.lamp = put(`${a}-lamp`, "avif", await shrink(light, 1024, 50));
  return [a, { base, lamp, files }];
}));
const atlases = Object.fromEntries(packed);

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(path.join(src, "raw.glb"));
for (const node of doc.getRoot().listNodes()) {
  // the furniture models carry far more triangles than the room ever shows
  if (node.getName() !== "static_side") continue;
  for (const p of node.getMesh().listPrimitives()) {
    weldPrimitive(p);
    simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: 0.6, error: 0.0004 });
    compactPrimitive(p);
  }
}
await doc.transform(textureCompress({ encoder: sharp, targetFormat: "avif", quality: 62, effort: 6 }), meshopt({ encoder: MeshoptEncoder, level: "medium", quantizeTexcoord: 14 }));
// gzip in the file itself: not every host compresses .glb
const room = put("room", "glb.gz", gzipSync(await io.writeBinary(doc), { level: 9 }));

const poses = JSON.parse(readFileSync(path.join(here, "poses.json"), "utf8"));
writeFileSync(path.join(here, "../../src/three/scene.json"), `${JSON.stringify({ room, atlases, poses, walk: { x: [-1.1, 1.35], z: [-0.3, 1.85] } }, null, 1)}\n`);

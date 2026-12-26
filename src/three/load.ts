import {
  DataTexture,
  type IUniform,
  type Material,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  type ShaderMaterial,
  SRGBColorSpace,
  Texture,
  type WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { Anchors } from "./camera";
import { bakedMaterial, dimmable } from "./material";
import type { Level } from "./quality";
import files from "./scene.json";

const ROOT = "/scene/";
type Files = { s: string; m: string; l?: string; lamp?: string };
const ATLASES = Object.entries(files.atlases as Record<string, { base: number; lamp: number; files: Files }>);

export interface Room {
  scene: Object3D;
  anchors: Anchors;
  /** contract name (empty in Blender) to object */
  nodes: Map<string, Object3D>;
  hits: Object3D[];
  uLamp: IUniform<number>;
  /** 1 the room as baked, lower while a hologram is on */
  uDim: IUniform<number>;
  /** Swaps in the larger textures `level` may have; `still` resolves when an upload cannot be noticed. */
  sharpen(level: () => Level, still: () => Promise<void>): Promise<void>;
  dispose(): void;
}

/** A phone's connection drops now and then: three tries before the room gives up. */
async function get(url: string, signal: AbortSignal, tries = 3): Promise<Blob> {
  try {
    // started by the inline script in layout.tsx; each is used once
    const early = (window as { __early?: Record<string, Promise<Blob | null>> }).__early;
    const first = early?.[url];
    if (first) {
      delete early[url];
      const blob = await first;
      if (blob) return blob;
    }
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    return await res.blob();
  } catch (error) {
    if (tries < 2 || signal.aborted || !(error instanceof TypeError)) throw error;
    await new Promise((next) => setTimeout(next, 400));
    return get(url, signal, tries - 1);
  }
}
/** Ends the current task, so that the page can answer in between. */
export const breathe = () => new Promise<void>((next) => setTimeout(next));

async function atlasTexture(file: string, renderer: WebGLRenderer, signal: AbortSignal, anisotropy: number): Promise<Texture> {
  const url = ROOT + file;
  const blob = await get(url, signal);
  // decoded off the main thread; an <img> would be decoded again, blocking, during the upload
  const bitmap = await createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const tex = new Texture(bitmap);
  tex.flipY = false; // glTF UV origin
  tex.colorSpace = SRGBColorSpace; // the bake is sRGB encoded, the GPU decodes it
  tex.anisotropy = Math.min(anisotropy, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

/** Extras may sit on the mesh, its material, or the empty above it. */
function extra(o: Object3D, key: string): unknown {
  const m = (o as Mesh).material as Material | undefined;
  if (m?.userData[key] !== undefined) return m.userData[key];
  for (let p: Object3D | null = o; p; p = p.parent) if (p.userData[key] !== undefined) return p.userData[key];
  return undefined;
}

export async function loadRoom(renderer: WebGLRenderer, signal: AbortSignal, level: Level): Promise<Room> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const anchors = files as unknown as Anchors;
  const textures: Texture[] = [];
  const black = new DataTexture(new Uint8Array(4), 1, 1);
  black.needsUpdate = true;
  textures.push(black);
  const uLamp = { value: 0 };
  const uDim = { value: 1 };
  const atlases = new Map<string, ShaderMaterial>();
  const [gltf] = await Promise.all([
    get(ROOT + files.room, signal)
      .then((blob) => new Response(blob.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer())
      .then((glb) => loader.parseAsync(glb, ROOT)),
    ...ATLASES.map(async ([name, scale]) => {
      const [base, lamp] = await Promise.all([
        atlasTexture(scale.files.s, renderer, signal, level.anisotropy),
        scale.files.lamp ? atlasTexture(scale.files.lamp, renderer, signal, level.anisotropy) : black,
      ]);
      textures.push(base);
      if (lamp !== black) textures.push(lamp);
      renderer.initTexture(base); // while the rest is still on its way
      atlases.set(name, bakedMaterial(base, lamp, scale, uLamp, uDim));
    }),
  ]);

  const nodes = new Map<string, Object3D>();
  const hits: Object3D[] = [];
  const materials = new Set<Material>(atlases.values());
  const meshes: Mesh[] = [];
  gltf.scene.traverse((o) => {
    // the loader renames duplicates and keeps the Blender name in userData
    const name = o.userData.name as string | undefined;
    // mesh children are often named after their empty; the contract node is the outermost one
    const prefix = name?.slice(0, name.indexOf("_") + 1);
    let child = false;
    for (let a = o.parent; prefix && a; a = a.parent) child ||= !!a.userData.name?.startsWith(prefix);
    if (name && !child) nodes.set(name, o);
    if (o instanceof Mesh) meshes.push(o);
  });
  for (const [name, o] of nodes) {
    if (!name.startsWith("hit_")) continue;
    o.visible = false; // still raycast
    hits.push(o);
  }
  const isHit = (o: Object3D): boolean => hits.includes(o) || (!!o.parent && isHit(o.parent));
  for (const mesh of meshes) {
    const old = mesh.material as MeshBasicMaterial & { emissiveMap?: Texture | null };
    materials.add(old);
    const map = old.map ?? old.emissiveMap ?? null;
    if (map) textures.push(map);
    if (isHit(mesh)) continue;
    const atlas = extra(mesh, "atlas") as string | undefined;
    const baked = atlas && !extra(mesh, "unlit") ? atlases.get(atlas) : undefined;
    if (baked) {
      if (!mesh.geometry.attributes.uv) throw new Error(`${mesh.name}: baked mesh without UVs`);
      mesh.material = baked;
    } else {
      if (!extra(mesh, "unlit")) console.warn(`room: ${mesh.name} has neither atlas nor unlit`);
      const flat = new MeshBasicMaterial({
        map,
        color: old.color,
        toneMapped: false,
        transparent: old.transparent,
        opacity: old.opacity,
        alphaTest: old.alphaTest,
        side: old.side,
      });
      materials.add(flat);
      mesh.material = dimmable(flat, uDim);
    }
  }

  const dispose = () => {
    for (const m of meshes) m.geometry.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) {
      t.dispose();
      if (typeof ImageBitmap !== "undefined" && t.image instanceof ImageBitmap) t.image.close();
    }
  };
  for (const t of textures) {
    if (signal.aborted) break;
    renderer.initTexture(t); // upload before the reveal, one per task so the page stays responsive
    await breathe();
  }
  // AVIF, not KTX2: the Basis transcoder builds functions from strings, which the CSP forbids
  const sharpen = async (level: () => Level, still: () => Promise<void>) => {
    const steps = (["m", "l"] as const).flatMap((size) => ATLASES.map(([name, a]) => ({ name, size, file: a.files[size] })));
    for (const { name, size, file } of steps) {
      if (!file || !level().sizes.includes(size)) continue;
      const tex = await atlasTexture(file, renderer, signal, level().anisotropy);
      // the largest ones take a moment to upload; the others change unseen while the camera moves in
      if (size === "l" || level().name !== "high") await still();
      if (signal.aborted) return (tex.image as ImageBitmap).close();
      renderer.initTexture(tex);
      const { base } = atlases.get(name)!.uniforms;
      const old = base.value as Texture;
      base.value = tex;
      textures[textures.indexOf(old)] = tex;
      old.dispose();
      (old.image as ImageBitmap).close();
    }
  };
  return { scene: gltf.scene, anchors, nodes, hits, uLamp, uDim, sharpen, dispose };
}

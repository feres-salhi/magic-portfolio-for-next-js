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

const ROOT = "/scene/";

export interface Room {
  scene: Object3D;
  anchors: Anchors;
  /** contract name (empty in Blender) to object */
  nodes: Map<string, Object3D>;
  hits: Object3D[];
  uLamp: IUniform<number>;
  /** 1 the room as baked, lower while a hologram is on */
  uDim: IUniform<number>;
  /** Swaps the printed artwork for its 4096 px version; `still` resolves when an upload cannot be noticed. */
  sharpen(still: () => Promise<void>): Promise<void>;
  dispose(): void;
}

async function get(url: string, signal: AbortSignal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res;
}

async function atlasTexture(url: string, renderer: WebGLRenderer, signal: AbortSignal): Promise<Texture> {
  const blob = await (await get(url, signal)).blob();
  // decoded off the main thread; an <img> would be decoded again, blocking, during the upload
  const bitmap = await createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const tex = new Texture(bitmap);
  tex.flipY = false; // glTF UV origin
  tex.colorSpace = SRGBColorSpace; // the bake is sRGB encoded, the GPU decodes it
  tex.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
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

export async function loadRoom(renderer: WebGLRenderer, signal: AbortSignal): Promise<Room> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [anchors, glb] = await Promise.all([
    get(`${ROOT}anchors.json`, signal).then((r) => r.json() as Promise<Anchors>),
    get(`${ROOT}room.glb`, signal).then((r) => r.arrayBuffer()),
  ]);
  const textures: Texture[] = [];
  const black = new DataTexture(new Uint8Array(4), 1, 1);
  black.needsUpdate = true;
  textures.push(black);
  const uLamp = { value: 0 };
  const uDim = { value: 1 };
  const atlases = new Map<string, ShaderMaterial>();
  const [gltf] = await Promise.all([
    loader.parseAsync(glb, ROOT),
    ...Object.entries(anchors.atlases).map(async ([name, scale]) => {
      const [base, lamp] = await Promise.all([
        atlasTexture(`${ROOT}${name}-base.webp`, renderer, signal),
        scale.lamp ? atlasTexture(`${ROOT}${name}-lamp.webp`, renderer, signal) : black,
      ]);
      textures.push(base);
      if (lamp !== black) textures.push(lamp);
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
    await new Promise((next) => setTimeout(next));
  }
  // WebP, not KTX2: the Basis transcoder builds functions from strings, which the CSP forbids
  const sharpen = async (still: () => Promise<void>) => {
    for (const [name, { fine }] of Object.entries(anchors.atlases)) {
      if (!fine) continue;
      const tex = await atlasTexture(`${ROOT}${name}-base-4096.webp`, renderer, signal);
      await still();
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

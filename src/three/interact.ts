// Everything in the room that moves or glows.
import {
  AdditiveBlending,
  Color,
  Mesh,
  MeshBasicMaterial,
  type PerspectiveCamera,
  PlaneGeometry,
  ShaderMaterial,
  type Object3D,
  Vector2,
  Vector3,
} from "three";
import { FLAGS, flagById } from "../state/flags";
import { ITEMS, LAMP } from "../state/items";
import type { WorkspaceState } from "../state/store";
import type { Face } from "./camera";
import type { Room } from "./load";
import { damp, smootherstep } from "./math";
import { boxPoints, facePoints } from "./screens";

export interface Thing {
  id: string;
  node: Object3D;
  hit: Object3D | null;
  face: Face;
  /** corners of the click area */
  box: Vector3[];
  /** corners of what the camera and the docked screen cover when focused */
  quad: Vector3[];
  /** the notebook lies open then: both pages */
  open: Face;
}

const MOVABLE = /^(monitor|news|phone|notebook)$|^(book|award)_|^flag_\d$/;
/** what a captured flag turns */
const CAPTURED = 0x5be39a;
const PULSE = new Set(["projects", "news", "skills", "contact", "about"]);
const PAD = 0.05;
/** from the middle of the notebook's right page to its spine (build.py) */
const SPINE = 0.105;
/** the objects on the shelf bring their own life (holo/shelf.ts) */
export const isHolo = (id: string) => id.startsWith("holo-");

export function findThings(room: Room): Map<string, Thing> {
  const things = new Map<string, Thing>();
  room.scene.updateMatrixWorld(true);
  for (const item of [...ITEMS, LAMP, ...FLAGS]) {
    const node = room.nodes.get(item.node);
    const { w, h } = node?.userData ?? {};
    if (!node || !(w > 0) || !(h > 0)) {
      console.warn(`room: no node with a size for "${item.id}"`);
      continue;
    }
    const face: Face = {
      p: node.getWorldPosition(new Vector3()),
      q: node.getWorldQuaternion(node.quaternion.clone()),
      // the scene and its labels reach further than the node says
      w: isHolo(item.id) ? 0.88 : w,
      h: isHolo(item.id) ? 0.9 : h,
      slide: item.node.startsWith("book_") ? 0.15 : 0,
      holo: isHolo(item.id),
    };
    const hit = room.nodes.get(`hit_${item.node}`) ?? null;
    const open = item.id === "about" ? { ...face, p: face.p.clone().add(new Vector3(-SPINE, 0, 0).applyQuaternion(face.q)), w: w + 2 * SPINE, book: true } : face;
    things.set(item.id, { id: item.id, node, hit, face, open, quad: facePoints(open), box: hit ? boxPoints(hit) : facePoints(face) });
  }
  return things;
}

/** A soft rounded-rectangle outline, a little larger than the face. */
function glowPlane(face: Face) {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uHalf: { value: new Vector2(face.w / 2, face.h / 2) },
      uColor: { value: new Color(0x6fd6ff) },
      uStrength: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vPos;
      void main() {
        vPos = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec2 uHalf;
      uniform vec3 uColor;
      uniform float uStrength;
      varying vec2 vPos;
      void main() {
        float r = min(0.015, min(uHalf.x, uHalf.y));
        vec2 q = abs(vPos) - uHalf + r;
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
        float a = exp(-abs(d) / (d > 0.0 ? 0.014 : 0.004));
        gl_FragColor = vec4(uColor, a * uStrength);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(new PlaneGeometry(face.w + 2 * PAD, face.h + 2 * PAD), material);
  mesh.visible = false;
  mesh.renderOrder = 3;
  return mesh;
}

export function createProps(room: Room, things: Map<string, Thing>) {
  const disposables: { dispose(): void }[] = [];

  const parts = [...things.values()].filter((t) => !isHolo(t.id)).map((thing) => {
    const normal = new Vector3(0, 0, 1).applyQuaternion(thing.face.q);
    const glow = glowPlane(thing.face);
    // placed in world space just in front of the face; it follows the lift by hand
    const glowRest = thing.face.p.clone().addScaledVector(normal, 0.006);
    glow.position.copy(glowRest);
    glow.quaternion.copy(thing.face.q);
    room.scene.add(glow);
    disposables.push(glow.geometry, glow.material);

    // screens ride on their movable group
    const body = [thing.node, thing.node.parent].find((o) => o && MOVABLE.test(o.userData.name ?? "")) ?? null;
    // the item's normal and up in the space the body moves in
    const toLocal = body?.parent?.getWorldQuaternion(body.quaternion.clone()).invert();
    return {
      thing,
      glow,
      glowRest,
      normal,
      body: toLocal ? body : null,
      rest: body?.position.clone(),
      up: toLocal && new Vector3(0, 1, 0).applyQuaternion(toLocal),
      out: toLocal && normal.clone().applyQuaternion(toLocal),
      hover: 0,
      slide: 0,
      /** undefined until the first look at the state: an old capture does not hop again */
      captured: undefined as boolean | undefined,
      hop: 1,
    };
  });

  const cover = room.nodes.get("notebook_cover");
  const coverRest = cover?.quaternion.clone();
  const coverTurn = cover?.quaternion.clone();
  const coverAxis = new Vector3();
  if (cover) coverAxis[(cover.userData.axis as "x" | "y" | "z") ?? "x"] = 1;
  let opened = 0;

  const leds = [2.3, 3.7, 1.7, 4.9].flatMap((period, i) => {
    const node = room.nodes.get(`blink_${i}`);
    if (!node) return [];
    const materials: { material: MeshBasicMaterial; colour: Color }[] = [];
    node.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const material = o.material as MeshBasicMaterial;
      materials.push({ material, colour: material.color.clone() });
    });
    return [{ at: node.getWorldPosition(new Vector3()), materials, period, on: true }];
  });

  // headlights and windows drifting by, outside the window in the left wall
  const lightGeometry = new PlaneGeometry(0.22, 0.05);
  lightGeometry.rotateY(Math.PI / 2);
  disposables.push(lightGeometry);
  const lights = [0xffd9a0, 0x9fd0ff, 0xffb070].map((color, i) => {
    const material = new MeshBasicMaterial({ color, transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false });
    disposables.push(material);
    const mesh = new Mesh(lightGeometry, material);
    mesh.position.set(-5.2 - i * 0.25, 1.12 + i * 0.1, i * 1.7 - 2.6);
    room.scene.add(mesh);
    return { mesh, speed: [0.22, -0.15, 0.1][i] };
  });
  const windowAt = new Vector3(-2.6, 1.6, -0.4);

  let lamp = 0;
  let clock = 0;
  const probe = new Vector3();
  const inView = (p: Vector3, camera: PerspectiveCamera) => {
    probe.copy(p).applyMatrix4(camera.matrixWorldInverse);
    if (probe.z > -camera.near) return false;
    probe.applyMatrix4(camera.projectionMatrix);
    return Math.abs(probe.x) < 1.4 && Math.abs(probe.y) < 1.4;
  };

  return {
    /** `moving`: a tween is running. `ambient`: idle life worth 30 fps. `changed`: the picture differs. */
    update(state: WorkspaceState, dt: number, camera: PerspectiveCamera, reduced: boolean, pulse: boolean) {
      let moving = false;
      let ambient = false;
      let changed = false;
      clock += dt;

      for (const p of parts) {
        const { id, face } = p.thing;
        const focused = state.focus === id;
        const hover = state.hovered === id && !focused ? 1 : 0;
        const slide = focused ? face.slide : 0;
        const pulsing = pulse && PULSE.has(id) && !state.focus;
        const strengthNow = p.glow.material.uniforms.uStrength;
        if (p.hover !== hover) {
          p.hover = reduced ? hover : damp(p.hover, hover, dt, 10);
          moving ||= p.hover !== hover;
          changed = true;
        }
        if (p.slide !== slide) {
          p.slide = reduced ? slide : damp(p.slide, slide, dt, 4);
          moving ||= p.slide !== slide;
          changed = true;
        }
        if (flagById(id)) {
          const captured = state.flags.includes(id);
          if (captured && !p.captured) {
            if (p.captured === false && !reduced) p.hop = 0;
            // the flags share one material in the file
            p.body?.traverse((o) => {
              if (!(o instanceof Mesh)) return;
              const material = (o.material as MeshBasicMaterial).clone();
              material.color.set(CAPTURED);
              disposables.push(material);
              o.material = material;
            });
            p.glow.material.uniforms.uColor.value.set(CAPTURED);
            changed = true;
          }
          p.captured = captured;
        }
        let hop = 0;
        if (p.hop < 1) {
          p.hop = Math.min(1, p.hop + dt / 0.7);
          hop = Math.sin(p.hop * Math.PI) * 0.05;
          moving = changed = true;
        }
        const strength = Math.max(p.hover * 0.9, p.captured ? 0.5 : 0, pulsing ? 0.2 + 0.2 * Math.sin(clock * 2.6) : 0);
        if (pulsing) ambient ||= inView(face.p, camera);
        if (strength !== strengthNow.value) {
          strengthNow.value = strength;
          p.glow.visible = strength > 0;
          changed = true;
        }
        const lift = p.hover * 0.012 + hop;
        p.glow.position.copy(p.glowRest).addScaledVector(p.normal, p.slide);
        if (p.body) {
          p.body.position.copy(p.rest!).addScaledVector(p.up!, lift).addScaledVector(p.out!, p.slide);
          p.glow.position.y += lift;
        }
      }

      const open = state.focus === "about" ? 1 : 0;
      if (cover && opened !== open) {
        // as long as the flight that goes with it
        const step = reduced ? 1 : dt / (open ? 1.4 : 1.1);
        opened = open ? Math.min(1, opened + step) : Math.max(0, opened - step);
        const angle = smootherstep(opened) * Number(cover.userData.open ?? 0);
        cover.quaternion.copy(coverRest!).multiply(coverTurn!.setFromAxisAngle(coverAxis, angle));
        moving ||= opened !== open;
        changed = true;
      }

      const lit = state.lampOn ? 1 : 0;
      if (lamp !== lit) {
        lamp = reduced ? lit : damp(lamp, lit, dt, 7);
        room.uLamp.value = lamp;
        moving ||= lamp !== lit;
        changed = true;
      }

      if (!reduced) {
        for (const led of leds) {
          const seen = inView(led.at, camera);
          ambient ||= seen;
          const on = (clock / led.period) % 1 < 0.6;
          if (on === led.on) continue;
          led.on = on;
          for (const m of led.materials) m.material.color.copy(m.colour).multiplyScalar(on ? 1 : 0.15);
          changed ||= seen;
        }
        if (inView(windowAt, camera)) {
          ambient = changed = true;
          for (const { mesh, speed } of lights) {
            const z = mesh.position.z + speed * dt;
            mesh.position.z = z > 2 ? -3 : z < -3 ? 2 : z;
          }
        }
      }
      return { moving, ambient, changed: changed || moving };
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

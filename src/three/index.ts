import {
  Box3,
  Color,
  NeutralToneMapping,
  type Object3D,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { flagById } from "../state/flags";
import { openStory, progress, seek, tick } from "../state/holo";
import { itemById } from "../state/items";
import { getState, setState, subscribe } from "../state/store";
import { type Controller, createController } from "./camera";
import { createShelf } from "./holo/shelf";
import { createStage } from "./holo/stage";
import { createProps, findThings, isHolo, type Thing } from "./interact";
import { breathe, loadRoom, type Room } from "./load";
import { clamp, dockable, isDrag } from "./math";
import { createNewsScreen } from "./news";
import { LEVELS, pickLevel } from "./quality";
import { createDock, screenRect } from "./screens";
import { copyShot, createShot } from "./transition";

export interface MountOptions {
  onReady(): void;
  onFail(reason: string): void;
  /** an item (or "lamp") was clicked */
  onActivate(id: string): void;
  /** a click on empty space or a zoom out while focused */
  onExit(): void;
}

interface Api {
  turn(direction: -1 | 1): void;
  reset(): void;
  rectOfItem(id: string): DOMRect | null;
  faceItem(id: string): void;
  screenRectOf(node: string): DOMRect | null;
}

let api: Api | null = null;
const frameListeners = new Set<() => void>();

/** Where a screen currently is in the viewport, for the dialog that grows out of it. */
export const screenRectOf = (node: string): DOMRect | null => api?.screenRectOf(node) ?? null;
export const turn = (direction: -1 | 1) => api?.turn(direction);
export const reset = () => api?.reset();
export const rectOfItem = (id: string): DOMRect | null => api?.rectOfItem(id) ?? null;
export const faceItem = (id: string) => api?.faceItem(id);
export function onFrame(cb: () => void): () => void {
  frameListeners.add(cb);
  return () => void frameListeners.delete(cb);
}

const KEYS: Record<string, [turn: number, walk: number]> = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, 1],
  KeyW: [0, 1],
  ArrowDown: [0, -1],
  KeyS: [0, -1],
};
const scrolls = (el: Element | null): boolean =>
  !!el && ((el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) || scrolls(el.parentElement));
/** a hit on a group box gives way to what stands inside it (a flag only if it really is inside) */
const GROUPS = new Set(["library", "achievements", "hardware"]);
const inGroup = (id: string) => id.startsWith("book-") || id.startsWith("award-") || id === "lamp";

export function mount(canvas: HTMLCanvasElement, options: MountOptions): () => void {
  let renderer: WebGLRenderer;
  try {
    // asked for here, because three reports a missing one as an error on the console
    const context = canvas.getContext("webgl2", { antialias: true, failIfMajorPerformanceCaveat: true, depth: true, stencil: false, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance" });
    if (!context) throw new Error("no WebGL2");
    renderer = new WebGLRenderer({ canvas, context });
    renderer.debug.checkShaderErrors = location.search.includes("debug"); // the check waits for the graphics card
  } catch {
    queueMicrotask(() => options.onFail("webgl-unavailable"));
    return () => {};
  }
  renderer.toneMapping = NeutralToneMapping;
  canvas.style.touchAction = "none";

  const abort = new AbortController();
  const { signal } = abort;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const camera = new PerspectiveCamera(50, 1, 0.05, 30);
  const scene = new Scene();
  scene.background = new Color(0x101a2e); // unlike a clear colour, survives a context restore
  const dock = createDock();
  const cleanups: (() => void)[] = [];

  let raf = 0;
  let lastRender = 0;
  let urgent = true;
  let active = false;
  let ambient = false;
  let frames = 0;
  let dead = false;
  let lost = false;
  let lostTimer = 0;
  let controller: Controller | null = null;
  let draw: ((dt: number, t: number, forced: boolean) => void) | null = null;

  // resolution: `motion` follows the frame rate, `rest` is the sharpest the budget allows
  let restDpr = 1;
  let motionDpr = 1.5;
  let dpr = 1;
  let window8 = 0;
  let fast = 0;
  // quality: starts from what the device says, then follows the measured frames
  const best = pickLevel();
  let level = best;
  let struggling = 0;
  let easy = 0;
  let retried = false;
  let steady = false; // half the frame rate, evenly, for devices that cannot hold more
  let relevel = () => {};
  const times = new Float32Array(600);
  let timed = 0;

  const schedule = () => {
    if (!raf && draw && !dead && !lost && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const invalidate = () => {
    urgent = true;
    schedule();
  };

  function adapt(interval: number) {
    times[timed++ % times.length] = interval;
    window8 = ((window8 << 1) | (interval > 20 ? 1 : 0)) & 0xff;
    let slow = 0;
    for (let bits = window8; bits; bits &= bits - 1) slow++;
    fast = interval < 18 ? fast + 1 : 0;
    // half of the last eight: a single stall costs no resolution
    if (slow >= 4 && motionDpr > LEVELS[level].floor) {
      motionDpr = Math.max(LEVELS[level].floor, motionDpr - 0.25);
      window8 = 0;
    } else if (!steady && (struggling = slow >= 4 ? struggling + 1 : 0) > 45) {
      // the resolution alone does not help
      struggling = easy = 0;
      if (level > 0) {
        level--;
        relevel();
      } else steady = true;
    } else if (level < best && !retried && (easy = interval < 18 ? easy + 1 : 0) > 900) {
      retried = true; // once: going back and forth would show
      level++;
      relevel();
    } else if (fast >= 180 && motionDpr < restDpr) {
      motionDpr = Math.min(restDpr, motionDpr + 0.25);
      fast = 0;
    }
  }

  function frame(t: number) {
    raf = 0;
    // only the ticker, lamps and window lights: 30 fps is plenty
    if (!urgent && (!active || steady) && t - lastRender < 30) return schedule();
    const forced = urgent;
    urgent = false;
    const interval = lastRender ? t - lastRender : 0;
    if (active && !steady && interval && interval < 250) adapt(interval);
    lastRender = t;
    draw!(interval ? Math.min(interval / 1000, 0.1) : 1 / 60, t, forced);
    if (active || ambient) schedule();
    else {
      controller!.rest();
      lastRender = 0;
    }
  }

  const dispose = () => {
    if (dead) return;
    dead = true;
    abort.abort();
    cancelAnimationFrame(raf);
    clearTimeout(lostTimer);
    for (const c of cleanups) c();
    dock.clear();
    renderer.dispose();
    // give the GPU context back, unless React is about to mount on the same canvas again
    setTimeout(() => {
      if (!canvas.isConnected) renderer.forceContextLoss();
    });
    api = null;
    canvas.style.cursor = "";
    canvas.removeAttribute("data-fading");
    delete (window as { __room?: unknown }).__room;
    setState({ ready: false, hovered: null, camera: "free" });
  };
  const fail = (reason: string) => {
    if (dead) return;
    dispose();
    options.onFail(reason);
  };

  canvas.addEventListener(
    "webglcontextlost",
    (e) => {
      e.preventDefault();
      lost = true;
      cancelAnimationFrame(raf);
      raf = lastRender = 0;
      dock.clear();
      lostTimer = window.setTimeout(() => fail("context-lost"), 3000);
    },
    { signal },
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      clearTimeout(lostTimer);
      lost = false;
      invalidate();
    },
    { signal },
  );

  /** Reduced motion: no flights, the picture changes in the middle of a short fade. */
  const fade = (cut: () => void) => {
    if (!reduced.matches) return false;
    canvas.setAttribute("data-fading", "");
    const timers = [
      setTimeout(() => {
        cut();
        invalidate();
      }, 75),
      setTimeout(() => canvas.removeAttribute("data-fading"), 150),
    ];
    cleanups.push(() => timers.forEach(clearTimeout));
    return true;
  };

  async function run(room: Room) {
    const things = findThings(room);
    const props = createProps(room, things);
    cleanups.push(props.dispose);
    const all = [...things.values()];
    const hits = all.flatMap((t) => (t.hit ? [t.hit] : []));
    const cam = createController(
      room.anchors,
      new Map(all.map((t) => [t.id, t.open])),
      hits.map((h) => new Box3().setFromObject(h).expandByScalar(0.05)),
      fade,
    );
    controller = cam;
    const newsThing = things.get("news");
    const newsNode = room.nodes.get("screen_news");
    const news = newsNode && createNewsScreen(newsNode, { invalidate, reduced, uDim: room.uDim });
    if (news) cleanups.push(news.dispose);
    const shelf = await createShelf(things, scene, room.uDim);
    const stage = createStage(things, scene, renderer, camera, room.uDim, invalidate, () => LEVELS[level].detail);
    cleanups.push(shelf.dispose, stage.dispose);
    // the objects and the news screen are new since the room was compiled
    await breathe();
    await renderer.compileAsync(scene, camera);
    if (dead) return;

    let width = 1;
    let height = 1;
    let offset = { x: 0, y: 0 };
    let sizeDirty = true;
    let sized = "";
    const measure = () => {
      sizeDirty = false;
      const c = canvas.getBoundingClientRect();
      width = Math.max(1, Math.round(c.width));
      height = Math.max(1, Math.round(c.height));
      offset = { x: c.left, y: c.top };
      restDpr = Math.min(devicePixelRatio, 2, Math.sqrt(LEVELS[level].pixels / (width * height)));
      motionDpr = Math.min(motionDpr, restDpr);
      cam.resize(width, height);
    };
    relevel = () => {
      sizeDirty = true;
    };
    const resize = (next: number) => {
      const key = `${width} ${height} ${next}`;
      if (key === sized) return false;
      sized = key;
      dpr = next;
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      return true;
    };
    const place = () => {
      const { p, q, fov } = cam.shot;
      camera.position.copy(p);
      camera.quaternion.copy(q);
      camera.fov = fov;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    };
    const toViewport = (r: ReturnType<typeof screenRect>) =>
      r && new DOMRect(r.x + offset.x, r.y + offset.y, r.width, r.height);

    // ---- input state ----
    const pointers = new Map<number, { x: number; y: number }>();
    let press: { x: number; y: number; t: number; moved: boolean; touch: boolean } | null = null;
    let pinched = false;
    let pinchFrom = 0;
    let pinch = 0;
    const velocity = [0, 0];
    let mouse: { x: number; y: number } | null = null;
    let picked: string | null = null;
    const held = new Set<string>();
    let zoomedOut = 0;
    let exited = false;
    let swallow = false;
    let waiting = true; // the first picture stays still while it is crossfaded
    let intro = false;
    let touched = !matchMedia("(pointer: coarse)").matches;
    let moveAt = -1e9;
    const shown = createShot();
    const at = new Vector3();

    const raycaster = new Raycaster();
    const ndc = new Vector2();
    const owner = (o: Object3D | null): Thing | undefined => {
      while (o && !hits.includes(o)) o = o.parent;
      return all.find((t) => t.hit === o);
    };
    const pick = (x: number, y: number, touch: boolean): string | null => {
      if (getState().openProject !== null) return null;
      ndc.set(((x - offset.x) / width) * 2 - 1, 1 - ((y - offset.y) / height) * 2);
      raycaster.setFromCamera(ndc, camera);
      const found = raycaster.intersectObjects(hits, true).map((i) => owner(i.object)!.id);
      if (found.length) {
        if (!GROUPS.has(found[0])) return found[0];
        const around = new Box3().setFromPoints(all.find((t) => t.id === found[0])!.box);
        return found.find((id) => inGroup(id) || (flagById(id) && around.containsPoint(all.find((t) => t.id === id)!.face.p))) || found[0];
      }
      if (!touch) return null;
      let best: string | null = null;
      let nearest = Infinity;
      // items come first: a near miss on one must not be taken by a flag
      for (const t of all) {
        if (best && flagById(t.id)) break;
        const r = screenRect(t.box, camera, width, height);
        if (!r) continue;
        const dx = Math.abs(x - offset.x - r.x - r.width / 2);
        const dy = Math.abs(y - offset.y - r.y - r.height / 2);
        if (dx > Math.max(44, r.width) / 2 || dy > Math.max(44, r.height) / 2) continue;
        if (Math.hypot(dx, dy) < nearest) {
          nearest = Math.hypot(dx, dy);
          best = t.id;
        }
      }
      return best;
    };
    /** The room behind an open hologram is dark: only what still shows, the objects on the shelf, can be clicked. */
    const lit = (id: string | null, focus: string | null) => (focus && isHolo(focus) && id !== focus && (!id || !isHolo(id) || id === "holo-folivora") ? null : id);
    const hover = () => {
      const id = lit(mouse && !press?.moved ? pick(mouse.x, mouse.y, false) : null, getState().focus);
      const focus = getState().focus;
      canvas.style.cursor = id && id !== focus ? "pointer" : focus ? "default" : press?.moved ? "grabbing" : "grab";
      // write only on change, so keyboard focus set by the interface is not overwritten
      if (id === picked) return;
      picked = id;
      setState({ hovered: id });
    };
    /** Up close the generous hit box also covers the wall around the item. */
    const beside = (id: string, x: number, y: number) => {
      const r = toViewport(screenRect(things.get(id)!.quad, camera, width, height));
      return !!r && (x < r.left - 24 || x > r.right + 24 || y < r.top - 24 || y > r.bottom + 24);
    };
    const tap = (x: number, y: number, touch: boolean) => {
      const focus = getState().focus;
      const id = lit(pick(x, y, touch), focus);
      // the scene itself is not empty space
      if (!id && focus && isHolo(focus) && !beside(focus, x, y)) return;
      if (id && id !== focus) options.onActivate(id);
      else if (focus && (!id || beside(focus, x, y))) options.onExit();
    };

    const played = () => {
      try {
        sessionStorage.setItem("intro", "1");
      } catch {
        // storage blocked: the intro may play again
      }
    };
    /** Any input cuts the intro short. True if this one did, and is used up. */
    const skip = () => {
      if (!intro || (!waiting && cam.mode !== "intro")) return false;
      intro = waiting = false;
      played();
      cam.skip();
      invalidate();
      return true;
    };

    let standing = false;
    draw = (dt, t, forced) => {
      if (sizeDirty) measure();
      const state = getState();
      if (!waiting && state.focus !== cam.focus) {
        cam.setFocus(state.focus);
        zoomedOut = 0;
        exited = false;
        held.clear();
      }
      let turnKey = 0;
      let walkKey = 0;
      for (const code of held) {
        turnKey += KEYS[code][0];
        walkKey += KEYS[code][1];
      }
      cam.keys(clamp(turnKey, -1, 1), clamp(walkKey, -1, 1));
      const flying = cam.update(Math.min(dt, 0.05));
      place();

      const { p, q, fov } = cam.shot;
      const changed = !shown.p.equals(p) || !shown.q.equals(q) || shown.fov !== fov;
      copyShot(shown, cam.shot);
      const prop = props.update(state, dt, camera, reduced.matches, !touched && !reduced.matches);

      // the hologram's clock runs only while its scene stands in front of the visitor
      openStory(state.focus && isHolo(state.focus) ? state.focus : null);
      // the clock first, then the picture: the words and the scene change in the same frame
      const telling = standing && cam.mode === "focused" && getState().holoPlaying;
      if (telling) tick(dt);
      const holo = stage.update(getState(), dt, reduced.matches, height, dpr);
      standing = holo.ready;
      const life = shelf.update(state, dt, camera, reduced.matches, mouse && { x: ((mouse.x - offset.x) / width) * 2 - 1, y: 1 - ((mouse.y - offset.y) / height) * 2 }, stage.lit);

      let ticking = false;
      if (news && newsThing && state.openProject === null && !(state.focus && isHolo(state.focus))) {
        const depth = -at.copy(newsThing.face.p).applyMatrix4(camera.matrixWorldInverse).z;
        const x = at.applyMatrix4(camera.projectionMatrix).x;
        if (depth > camera.near && Math.abs(x) < 1.6) {
          ticking = news.update(dt, height / 2 / Math.tan((camera.fov * Math.PI) / 360) / depth);
        }
      }

      if (changed || prop.moving || pointers.size) moveAt = t;
      const before = active;
      active = flying || prop.moving || holo.moving || telling || held.size > 0 || t - moveAt < 200;
      ambient = prop.ambient || ticking || life.alive;
      const resized = resize(active ? motionDpr : restDpr);

      const item = cam.mode === "focused" ? itemById(cam.focus) : undefined;
      const el = item?.screen ? document.querySelector<HTMLElement>(`[data-screen="${item.screen}"]`) : null;
      const rect = el && toViewport(screenRect(things.get(item!.id)!.quad, camera, width, height));
      if (rect) dock.dock(el, rect, !dockable(item!.screen!, rect.width));
      else dock.clear();

      if (forced || resized || changed || prop.changed || ticking || life.changed || holo.moving || telling) {
        renderer.render(scene, camera);
        frames++;
      }
      setState({ camera: cam.mode });
      if (changed || resized) for (const cb of frameListeners) cb();
      // the room moved under a resting mouse
      if (before && !active && mouse) hover();
    };

    api = {
      turn(direction) {
        if (skip()) return;
        cam.turn(direction);
        invalidate();
      },
      reset() {
        if (skip()) return;
        cam.reset();
        invalidate();
      },
      faceItem(id) {
        skip();
        cam.face(id);
        invalidate();
      },
      rectOfItem(id) {
        const thing = things.get(id);
        return thing ? toViewport(screenRect(thing.box, camera, width, height)) : null;
      },
      screenRectOf(node) {
        const thing = all.find((t) => t.node.userData.name === node || t.node.userData.name === `screen_${node}`);
        return thing ? toViewport(screenRect(thing.quad, camera, width, height)) : null;
      },
    };

    // ---- events ----
    // first in line, so that the input which skips the intro does nothing else
    addEventListener(
      "pointerdown",
      () => {
        swallow = skip();
        touched = true;
      },
      { signal, capture: true },
    );
    // no scroll or fling gestures from here: Chrome would swallow the next tap on a button as "stop the fling"
    canvas.addEventListener("touchstart", (e) => e.preventDefault(), { signal, passive: false });
    canvas.addEventListener(
      "pointerdown",
      (e) => {
        if (e.button > 0 || swallow) return;
        e.preventDefault();
        canvas.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const touch = e.pointerType === "touch";
        if (pointers.size === 1) {
          press = { x: e.clientX, y: e.clientY, t: e.timeStamp, moved: false, touch };
          pinched = false;
          velocity[0] = velocity[1] = 0;
          cam.fling(0, 0);
        } else if (pointers.size === 2) {
          const [a, b] = [...pointers.values()];
          pinch = pinchFrom = Math.hypot(a.x - b.x, a.y - b.y);
          pinched = true;
        }
        invalidate();
      },
      { signal },
    );
    canvas.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType === "mouse") mouse = { x: e.clientX, y: e.clientY };
        const point = pointers.get(e.pointerId);
        if (!point) {
          if (mouse) hover();
          return;
        }
        const dx = e.clientX - point.x;
        const dy = e.clientY - point.y;
        point.x = e.clientX;
        point.y = e.clientY;
        if (pointers.size > 1) {
          const [a, b] = [...pointers.values()];
          const distance = Math.hypot(a.x - b.x, a.y - b.y);
          if (!getState().focus) cam.zoomBy(pinch / Math.max(1, distance));
          else if (distance < pinchFrom * 0.8 && !exited) {
            exited = true;
            options.onExit();
          }
          pinch = distance;
        } else if (press) {
          press.moved ||= isDrag(e.clientX - press.x, e.clientY - press.y, press.touch);
          if (!press.moved) return;
          // grabbing the room: the angle under the finger follows the finger
          const k = (camera.fov * Math.PI) / 180 / height;
          if (getState().focus && isHolo(getState().focus!)) stage.drag(dx, dy);
          else cam.look(dx * k, dy * k);
          const seconds = Math.max(0.008, (e.timeStamp - press.t) / 1000);
          press.t = e.timeStamp;
          velocity[0] += ((dx * k) / seconds - velocity[0]) * 0.5;
          velocity[1] += ((dy * k) / seconds - velocity[1]) * 0.5;
          hover();
        }
        invalidate();
      },
      { signal },
    );
    const release = (e: PointerEvent) => {
      if (!pointers.delete(e.pointerId)) return;
      if (pointers.size) {
        // one finger left after a pinch keeps dragging, and can no longer be a tap
        if (press) press = { ...press, moved: true, t: e.timeStamp };
        return;
      }
      const was = press;
      press = null;
      stage.release();
      if (e.type === "pointerup" && was && !was.moved && !pinched) tap(e.clientX, e.clientY, was.touch);
      else if (was?.moved && !pinched && !reduced.matches && !getState().focus && e.timeStamp - was.t < 80) cam.fling(velocity[0], velocity[1]);
      invalidate();
    };
    canvas.addEventListener("pointerup", release, { signal });
    canvas.addEventListener("pointercancel", release, { signal });
    canvas.addEventListener("lostpointercapture", release, { signal });
    canvas.addEventListener(
      "pointerleave",
      () => {
        mouse = null;
        hover();
      },
      { signal },
    );
    // pinching out over a docked screen: unzoomed, that gesture means nothing to the browser, so only watch it
    let spread = 0;
    const apart = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    addEventListener(
      "touchstart",
      (e) => {
        const plain = e.touches.length === 2 && (visualViewport?.scale ?? 1) <= 1.01;
        spread = plain && (e.target as Element).closest("[data-docked]") ? apart(e) : 0;
      },
      { signal, passive: true },
    );
    addEventListener(
      "touchmove",
      (e) => {
        if (!spread || e.touches.length !== 2 || apart(e) > spread * 0.8) return;
        spread = 0;
        if (getState().focus && getState().openProject === null) options.onExit();
      },
      { signal, passive: true },
    );
    addEventListener(
      "wheel",
      (e) => {
        if (e.ctrlKey || e.metaKey) return; // the browser's own zoom
        // the room, what floats over it, and a docked screen where it has nothing to scroll
        const el = e.target as Element;
        if (el !== canvas && !el.closest(".caption, .controls, .back, .holo") && (!el.closest("[data-docked]") || scrolls(el))) return;
        e.preventDefault();
        if (skip()) return;
        const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1);
        if (!getState().focus) cam.zoomBy(Math.exp(clamp(delta, -200, 200) * 0.0015));
        else {
          zoomedOut = Math.max(0, zoomedOut + delta);
          if (zoomedOut > 60 && !exited) {
            exited = true;
            options.onExit();
          }
        }
        invalidate();
      },
      { signal, passive: false },
    );
    addEventListener(
      "keydown",
      (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return held.clear();
        const used = skip();
        if (used || !(e.code in KEYS) || getState().focus) return;
        const target = e.target instanceof Element ? e.target : null;
        if (target?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [data-screen]')) return;
        if (document.querySelector("dialog[open]")) return;
        e.preventDefault();
        held.add(e.code);
        invalidate();
      },
      { signal },
    );
    addEventListener(
      "keyup",
      (e) => {
        if (held.delete(e.code)) invalidate();
      },
      { signal },
    );
    addEventListener("blur", () => held.clear(), { signal });
    document.addEventListener(
      "visibilitychange",
      () => {
        if (!document.hidden) return invalidate();
        cancelAnimationFrame(raf);
        raf = lastRender = 0;
        held.clear();
        cam.rest();
      },
      { signal },
    );
    reduced.addEventListener("change", invalidate, { signal });
    const observer = new ResizeObserver(() => {
      sizeDirty = true;
      invalidate();
    });
    observer.observe(canvas);
    cleanups.push(() => observer.disconnect(), subscribe(invalidate));

    if (new URLSearchParams(location.search).has("debug")) {
      (window as { __room?: unknown }).__room = {
        camera,
        scene,
        rectOfItem,
        info: () => renderer.info,
        get frames() {
          return frames;
        },
        get dpr() {
          return dpr;
        },
        /** intervals of the last moving frames, ms, oldest first */
        get times() {
          const n = Math.min(timed, times.length);
          return Array.from({ length: n }, (_, i) => times[(timed - n + i) % times.length]);
        },
        setPose(name: "home" | "start") {
          intro = waiting = false;
          cam.begin(name === "start");
          invalidate();
        },
        holo: { shown: stage.shown, progress, seek, live: () => stage.live },
        state: () => ({ mode: cam.mode, focus: cam.focus, ...cam.free, p: cam.free.p.toArray(), shot: cam.shot.p.toArray() }),
      };
    }

    // the head script decided which poster it showed; a second mount on this page starts at home
    try {
      intro = document.documentElement.dataset.poster === "start" && sessionStorage.getItem("intro") !== "1";
    } catch {
      intro = document.documentElement.dataset.poster === "start";
    }
    measure();
    cam.begin(intro);
    // the geometry goes to the graphics card in small portions, not all in the first picture
    const meshes: Object3D[] = [];
    scene.traverseVisible((o) => void ("isMesh" in o && meshes.push(o)));
    measure();
    resize(Math.min(motionDpr, restDpr));
    place();
    for (const o of meshes) o.visible = false;
    for (let i = 0; i < meshes.length; i += 12) {
      await breathe();
      if (dead) return;
      const part = meshes.slice(i, i + 12);
      for (const o of part) o.visible = true;
      renderer.render(scene, camera);
      for (const o of part) o.visible = false;
    }
    for (const o of meshes) o.visible = true;
    await breathe();
    if (dead) return;
    draw(0, 0, true); // first picture before the reveal
    await breathe();
    if (dead) return;
    setState({ ready: true });
    options.onReady();
    const timer = setTimeout(() => {
      if (!waiting) return;
      waiting = false;
      if (intro) {
        played();
        cam.intro();
      }
      invalidate();
    }, 350);
    cleanups.push(() => clearTimeout(timer));
    invalidate();

    void stage.prepare();

    const still = async () => {
      while (!dead && (waiting || active || pointers.size)) await new Promise((next) => setTimeout(next, 200));
      invalidate();
    };
    room.sharpen(() => LEVELS[level], still).then(invalidate, (error: unknown) => {
      if (!dead) console.warn("room: kept the smaller textures", error);
    });
  }

  loadRoom(renderer, signal, LEVELS[best])
    .then(async (room) => {
      if (dead) return room.dispose();
      cleanups.push(room.dispose);
      scene.add(room.scene);
      await run(room);
    })
    .catch((error: unknown) => {
      if (dead) return;
      console.error(error);
      fail(error instanceof Error ? error.message : "load-failed");
    });

  return dispose;
}

import { Color, NeutralToneMapping, type Object3D, PerspectiveCamera, Raycaster, Scene, Vector2, WebGLRenderer } from "three";
import { getState, SCENES, setState, subscribe } from "../state/store";
import { createRig, type View } from "./camera";
import { createInteractions } from "./interact";
import { loadRoom } from "./load";
import { clamp, damp, dockable, progressAt } from "./math";
import { createDock, screenRect } from "./screens";

export interface MountOptions {
  onReady(): void;
  onFail(reason: string): void;
  onActivate(name: string): void;
}

const IGNORE = "a, button, input, dialog, [data-panel], [data-screen]";
const YAW = 0.2;
const PITCH = 0.12;

let rectOf: ((name: string) => DOMRect | null) | null = null;

/** Where a screen currently is in the viewport, for the dialog that grows out of it. */
export const screenRectOf = (name: string): DOMRect | null => rectOf?.(name) ?? null;

export function mount(canvas: HTMLCanvasElement, options: MountOptions): () => void {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, failIfMajorPerformanceCaveat: true });
  } catch {
    queueMicrotask(() => options.onFail("webgl-unavailable"));
    return () => {};
  }
  renderer.toneMapping = NeutralToneMapping;

  const abort = new AbortController();
  const { signal } = abort;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const camera = new PerspectiveCamera(35, 1, 0.05, 30);
  const scene = new Scene();
  scene.background = new Color(0x101a2e); // unlike a clear colour, survives a context restore
  const dock = createDock();
  const cleanups: (() => void)[] = [];

  let raf = 0;
  let last = 0;
  let frames = 0;
  let dead = false;
  let lost = false;
  let lostTimer = 0;
  let dirty = true;
  let dpr = Math.min(devicePixelRatio, 1.5);
  let slow = 0;
  let timed = 0;
  let draw: ((dt: number) => boolean) | null = null;

  const invalidate = () => {
    if (!raf && draw && !dead && !lost) raf = requestAnimationFrame(frame);
  };

  function frame(t: number) {
    raf = 0;
    const interval = last ? t - last : 0;
    last = t;
    // only back-to-back frames say anything about speed; never steps back up
    if (interval && interval < 250) {
      // count slow frames, not their sum: one long stall must not cost resolution
      if (interval > 20) slow++;
      if (++timed === 30) {
        if (slow > 15 && dpr > 0.75) {
          dpr = Math.max(0.75, dpr - 0.25);
          dirty = true;
        }
        slow = timed = 0;
      }
    }
    frames++;
    if (draw!(interval ? interval / 1000 : 1 / 60)) invalidate();
    else last = slow = timed = 0;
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
    rectOf = null;
    document.documentElement.style.cursor = "";
    delete (window as { __room?: unknown }).__room;
    setState({ ready: false, hovered: null });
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
      raf = last = 0;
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
      dirty = true;
      invalidate();
    },
    { signal },
  );

  async function start() {
    const room = await loadRoom(renderer, signal);
    if (dead) return room.dispose();
    cleanups.push(room.dispose);
    scene.add(room.scene);
    const rig = createRig(room.anchors.poses);
    const interactions = createInteractions(room);
    await renderer.compileAsync(scene, camera);
    if (dead) return;

    const stageEl = document.querySelector<HTMLElement>("[data-stage]");
    const sections = SCENES.map((id) => document.querySelector<HTMLElement>(`[data-scene="${id}"]`));
    let tops: number[] = [];
    let stage = { x: 0, y: 0, width: 1, height: 1 };
    let width = 0;
    let height = 0;
    let sized = "";

    const measure = () => {
      dirty = false;
      const c = canvas.getBoundingClientRect();
      const s = stageEl?.getBoundingClientRect();
      width = Math.max(1, Math.round(c.width));
      height = Math.max(1, Math.round(c.height));
      stage =
        s && s.width > 0 && s.height > 0
          ? { x: s.left - c.left, y: s.top - c.top, width: s.width, height: s.height }
          : { x: 0, y: 0, width, height };
      const key = [width, height, dpr, stage.x, stage.y, stage.width, stage.height].join();
      if (key !== sized) {
        sized = key;
        dock.clear(); // held section heights are stale after a viewport change
        renderer.setPixelRatio(dpr);
        renderer.setSize(width, height, false);
      }
      let previous = 0;
      tops = sections.map((el) => {
        previous = el ? el.getBoundingClientRect().top + scrollY : previous;
        return previous;
      });
    };
    measure();

    let current = progressAt(scrollY, tops, height);
    if (reduced.matches) current = Math.round(current);
    const parallax: [number, number] = [0, 0];
    const look: [number, number] = [0, 0];
    const pointer: [number, number] = [0, 0];
    const dragged: [number, number] = [0, 0];
    let down: { x: number; y: number; mouse: boolean; moved: boolean } | null = null;
    let mouse: { x: number; y: number; over: boolean } | null = null;
    let picked: string | null = null;
    let docked = false;
    const zero: [number, number] = [0, 0];

    const view = (): View => ({
      progress: current,
      portrait: width < height,
      width,
      height,
      stage,
      parallax,
      look,
    });

    const raycaster = new Raycaster();
    const ndc = new Vector2();
    const pick = (x: number, y: number): string | null => {
      if (getState().openProject !== null) return null;
      const c = canvas.getBoundingClientRect();
      ndc.set(((x - c.left) / c.width) * 2 - 1, 1 - ((y - c.top) / c.height) * 2);
      raycaster.setFromCamera(ndc, camera);
      let o: Object3D | null = raycaster.intersectObjects(room.hits, true)[0]?.object ?? null;
      while (o && !room.hits.includes(o)) o = o.parent;
      return o ? (o.userData.name as string).slice(4) : null;
    };
    const hover = () => {
      const name = mouse?.over && !down?.moved ? pick(mouse.x, mouse.y) : null;
      // write only on change, so keyboard focus set by the interface is not overwritten
      if (name === picked) return;
      picked = name;
      document.documentElement.style.cursor = name ? "pointer" : "";
      setState({ hovered: name });
    };

    const ease = (pair: [number, number], goal: readonly [number, number], dt: number) => {
      let moving = false;
      for (const i of [0, 1] as const) {
        pair[i] = damp(pair[i], goal[i], dt, 6);
        moving ||= pair[i] !== goal[i];
      }
      return moving;
    };

    draw = (dt) => {
      if (dirty) measure();
      const state = getState();
      const snap = reduced.matches;
      const target = progressAt(scrollY, tops, height);
      const goal = snap ? Math.round(target) : target;
      current = snap ? goal : damp(current, goal, dt);
      const index = Math.round(goal);
      setState({ scene: SCENES[index] });
      let moving = current !== goal;
      moving = interactions.update(state, index, dt, snap) || moving;

      // Which screens of this stop could dock, judged from the pose without any pointer offset
      const wanted: [HTMLElement, string][] = [];
      const atStop = current === goal && Number.isInteger(current);
      if (atStop) {
        rig(camera, { ...view(), parallax: zero, look: zero });
        for (const el of sections[current]?.querySelectorAll<HTMLElement>("[data-screen]") ?? []) {
          const name = el.dataset.screen!;
          const node = room.nodes.get(`screen_${name}`);
          const r = node && screenRect(node, camera, width, height);
          if (r && dockable(name, r.width)) wanted.push([el, name]);
        }
      }
      docked = wanted.length > 0;

      const still = snap || docked || state.openProject !== null;
      if (snap) {
        parallax.fill(0);
        look.fill(0);
      } else {
        moving = ease(parallax, still ? zero : pointer, dt) || moving;
        moving = ease(look, still || !down?.mouse ? zero : dragged, dt) || moving;
      }
      rig(camera, view());

      // the lid must have finished opening before the laptop screen is where the DOM will go
      if (docked && !moving) {
        const c = canvas.getBoundingClientRect();
        for (const [el, name] of wanted) {
          const r = screenRect(room.nodes.get(`screen_${name}`)!, camera, width, height)!;
          dock.dock(el, { ...r, x: r.x + c.left, y: r.y + c.top });
        }
      } else dock.clear();

      renderer.render(scene, camera);
      // the room moved under a resting mouse
      if (!moving) hover();
      return moving;
    };

    rectOf = (name) => {
      const node = room.nodes.get(name.startsWith("screen_") ? name : `screen_${name}`);
      const r = node && screenRect(node, camera, width, height);
      if (!r) return null;
      const c = canvas.getBoundingClientRect();
      return new DOMRect(r.x + c.left, r.y + c.top, r.width, r.height);
    };

    const ignored = (e: Event) => e.target instanceof Element && e.target.closest(IGNORE) !== null;
    const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void) =>
      addEventListener(type, fn, { signal, passive: type !== "pointerdown" });

    on("scroll", invalidate);
    on("pointermove", (e) => {
      if (e.pointerType !== "mouse") {
        if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down.moved = true;
        return;
      }
      mouse = { x: e.clientX, y: e.clientY, over: !ignored(e) };
      pointer[0] = clamp((e.clientX / innerWidth) * 2 - 1, -1, 1);
      pointer[1] = clamp((e.clientY / height) * 2 - 1, -1, 1);
      if (down) {
        const dx = e.clientX - down.x;
        const dy = e.clientY - down.y;
        if (Math.hypot(dx, dy) > 5) down.moved = true;
        if (down.moved) {
          dragged[0] = clamp(dx * 0.002, -YAW, YAW);
          dragged[1] = clamp(dy * 0.002, -PITCH, PITCH);
        }
      }
      hover();
      if (!reduced.matches && !docked && getState().openProject === null) invalidate();
    });
    on("pointerdown", (e) => {
      if (e.button !== 0 || ignored(e)) return;
      const isMouse = e.pointerType === "mouse";
      if (isMouse) e.preventDefault(); // a drag must not select page text
      dragged.fill(0);
      down = { x: e.clientX, y: e.clientY, mouse: isMouse, moved: false };
    });
    on("pointerup", (e) => {
      const tap = down && !down.moved && !ignored(e);
      down = null;
      invalidate();
      const name = tap ? pick(e.clientX, e.clientY) : null;
      if (name) options.onActivate(name);
    });
    on("pointercancel", () => {
      down = null;
      invalidate();
    });
    document.documentElement.addEventListener(
      "pointerleave",
      () => {
        mouse = down = null;
        pointer.fill(0);
        hover();
        invalidate();
      },
      { signal },
    );
    reduced.addEventListener("change", invalidate, { signal });

    const observer = new ResizeObserver(() => {
      dirty = true;
      invalidate();
    });
    for (const el of [canvas, stageEl, document.body, ...sections]) if (el) observer.observe(el);
    cleanups.push(() => observer.disconnect(), subscribe(invalidate));

    if (location.hash.includes("debug")) {
      (window as { __room?: unknown }).__room = {
        info: renderer.info,
        get frames() {
          return frames;
        },
        get dpr() {
          return dpr;
        },
      };
    }

    draw(0); // first picture before the reveal
    frames++;
    setState({ ready: true });
    options.onReady();
    invalidate();
  }

  start().catch((error: unknown) => {
    if (dead) return;
    console.error(error);
    fail(error instanceof Error ? error.message : "load-failed");
  });

  return dispose;
}

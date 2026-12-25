import { type SceneId, getState, setState } from "@/state/store";

/** The parts of src/three the interface calls. Optional members are tolerated if absent. */
export interface ThreeModule {
  mount(
    canvas: HTMLCanvasElement,
    hooks: { onReady(): void; onFail(reason: string): void; onActivate(name: string): void },
  ): () => void;
  canRun3D?(): boolean;
  screenRectOf?(name: string): { left?: number; x?: number; top?: number; y?: number; width: number; height: number } | null;
}
export const three: { current: ThreeModule | null } = { current: null };

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Clicks the browser should handle itself (new tab, download and so on). */
export const isModified = (e: React.MouseEvent) => e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;

export function go(id: SceneId) {
  const el = document.getElementById(id);
  if (!el) return;
  el.querySelector<HTMLElement>("h1, h2")?.focus({ preventScroll: true });
  el.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth" });
}

export function setView(view: "text" | "3d") {
  try {
    localStorage.setItem("view", view);
  } catch {
    // private mode: the choice lasts for this page only
  }
  setState({ mode: view, ready: false });
}

let origin: DOMRect | null = null;
let opener: HTMLElement | null = null;
export const dialogOrigin = () => origin;
/** Back closes the window too, and with a #fragment the browser then drops focus, so wait a moment. */
export const refocus = () => {
  const el = opener;
  opener = null;
  if (el) setTimeout(() => el.focus({ preventScroll: true }), 50);
};

export function openProject(slug: string, from?: Element) {
  const s = three.current?.screenRectOf?.("screen_monitor");
  origin =
    getState().mode === "3d" && s
      ? new DOMRect(s.left ?? s.x, s.top ?? s.y, s.width, s.height)
      : (from?.getBoundingClientRect() ?? null);
  if (getState().openProject) history.replaceState({ project: slug, y: history.state?.y }, "");
  else {
    opener = document.activeElement as HTMLElement;
    history.scrollRestoration = "manual"; // closing must not move the page
    history.pushState({ project: slug, y: scrollY }, "");
  }
  setState({ openProject: slug });
}

export function closeProject() {
  if (history.state?.project) history.back();
  else setState({ openProject: null });
}

/* One rule: the window is open exactly when the current history entry names a project. The entry also
   keeps the scroll position, so Back from a case study and a reload return to the same place. */
let place: number | null = null;
export function syncProject() {
  const entry = history.state;
  if (entry?.project) place = entry.y ?? null;
  if (place !== null) scrollTo({ top: place, behavior: "instant" });
  if (!entry?.project) {
    place = null;
    history.scrollRestoration = "auto";
  }
  setState({ openProject: entry?.project ?? null });
}

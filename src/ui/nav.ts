// The only place that changes store.focus and the browser history.
import { ITEMS, itemById } from "@/state/items";
import { getState, setState } from "@/state/store";

/** The parts of src/three the interface calls. */
export interface ThreeModule {
  mount(
    canvas: HTMLCanvasElement,
    hooks: { onReady(): void; onFail(reason: string): void; onActivate(id: string): void; onExit(): void },
  ): () => void;
  canRun3D?(): boolean;
  screenRectOf(node: string): DOMRect | null;
  turn(direction: -1 | 1): void;
  reset(): void;
  rectOfItem(id: string): DOMRect | null;
  faceItem(id: string): void;
  onFrame(cb: () => void): () => void;
}
export const three: { current: ThreeModule | null } = { current: null };

/** Names for the terminal's `go`; single books, awards and holograms are left out. */
export const SECTIONS = ITEMS.map((i) => i.id).filter((id) => !/^(book|award|holo)-/.test(id));

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Clicks the browser should handle itself (new tab, download and so on). */
export const isModified = (e: React.MouseEvent) => e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;

const bare = () => location.pathname + location.search;

/** The control to give keyboard focus back to after the room returns. */
let back: HTMLElement | null = null;

function remember() {
  const el = document.activeElement as HTMLElement | null;
  if (!el || el === document.body) back = null;
  // controls that disappear with the view cannot take focus back
  else if (!el.closest("[data-screen], .caption, .back, .holo")) {
    back = el.closest("#tour") ? (document.querySelector<HTMLElement>(".menu:not([hidden])") ?? el) : el;
    if (back.classList.contains("menu") && !back.offsetParent) back = el;
  }
}

export let restoring = false;
export function returnFocus() {
  const el = back;
  back = null;
  if (!el?.isConnected) return;
  restoring = true; // a focused room button must not turn the camera away from the earlier view
  el.focus({ preventScroll: true });
  restoring = false;
}

/** The text of an item; the story of a hologram is folded until someone asks for it. */
export function unfold(id: string) {
  const el = document.getElementById(id);
  if (el instanceof HTMLDetailsElement) el.open = true;
  return el;
}

function reveal(id: string) {
  const el = unfold(id);
  if (!el) return;
  (el.querySelector<HTMLElement>("h2, summary") ?? el).focus({ preventScroll: true });
  el.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth" });
}

/** Go to an item. From the free room this adds one history entry; between items it replaces it. */
export function enter(id: string) {
  if (!itemById(id)) return;
  const { focus, mode } = getState();
  if (focus !== id) {
    remember();
    const inItem = itemById(location.hash.slice(1)) !== undefined;
    if (inItem) history.replaceState({ ...history.state, item: id }, "", `#${id}`);
    else history.pushState({ item: id, pushed: true }, "", `#${id}`);
    setState({ focus: id });
  }
  if (mode === "text") reveal(id);
}

export function exitFocus() {
  if (!getState().focus) return;
  if (history.state?.pushed) history.back();
  else history.replaceState(null, "", bare());
  setState({ focus: null });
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
  const s = getState().mode === "3d" ? three.current?.screenRectOf("screen_monitor") : null;
  origin = s ?? from?.getBoundingClientRect() ?? null;
  if (getState().openProject) history.replaceState({ ...history.state, project: slug }, "");
  else {
    opener = document.activeElement as HTMLElement;
    history.scrollRestoration = "manual"; // closing must not move the page
    history.pushState({ ...history.state, pushed: false, project: slug, y: scrollY }, "");
  }
  setState({ openProject: slug });
}

export function closeProject() {
  if (history.state?.project) history.back();
  else setState({ openProject: null });
}

/* Two rules: the focus is the item named by the URL hash, and the project window is open exactly when
   the current history entry names a project. The entry also keeps the scroll position of the text view,
   so Back from a case study and a reload return to the same place. */
let place: number | null = null;
export function sync() {
  const entry = history.state;
  if (entry?.project) place = entry.y ?? null;
  const text = getState().mode !== "3d" && document.documentElement.dataset.view !== "3d";
  if (place !== null && text) scrollTo({ top: place, behavior: "instant" });
  if (!entry?.project) place = null;
  history.scrollRestoration = entry?.project || !text ? "manual" : "auto";
  setState({ focus: itemById(location.hash.slice(1))?.id ?? null, openProject: entry?.project ?? null });
}

import { useSyncExternalStore } from "react";

/** Tour order. Index is also the camera progress value. */
export const SCENES = [
  "arrival",
  "intro",
  "projects",
  "skills",
  "hardware",
  "library",
  "achievements",
  "contact",
  "about",
] as const;
export type SceneId = (typeof SCENES)[number];

export interface WorkspaceState {
  scene: SceneId;
  /** pending until the browser has been checked; text means no canvas at all */
  mode: "pending" | "3d" | "text";
  ready: boolean;
  /** GLB node name under the pointer or keyboard focus, e.g. "book_agentwarden" */
  hovered: string | null;
  openProject: string | null;
  lampOn: boolean;
}

const initial: WorkspaceState = {
  scene: "arrival",
  mode: "pending",
  ready: false,
  hovered: null,
  openProject: null,
  lampOn: false,
};

let state = initial;
const listeners = new Set<() => void>();

export const getState = () => state;

export function setState(patch: Partial<WorkspaceState>) {
  const keys = Object.keys(patch) as (keyof WorkspaceState)[];
  if (keys.every((k) => state[k] === patch[k])) return;
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Select a primitive or a stable reference; the selector runs on every change. */
export function useWorkspace<T>(select: (s: WorkspaceState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => select(state),
    () => select(initial),
  );
}

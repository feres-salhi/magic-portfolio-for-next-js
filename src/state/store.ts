import { useSyncExternalStore } from "react";

export interface WorkspaceState {
  /** pending until the browser has been checked; text means no canvas at all */
  mode: "pending" | "3d" | "text";
  /** the 3D room is on screen */
  ready: boolean;
  /** what the camera is doing; written by src/three only */
  camera: "intro" | "free" | "travelling" | "focused";
  /** id of the item the camera is at or on its way to (see items.ts); written by src/ui/nav.ts only */
  focus: string | null;
  /** id of the item under the pointer or keyboard focus */
  hovered: string | null;
  openProject: string | null;
  lampOn: boolean;
  /** ids of the captured flags (see flags.ts) */
  flags: readonly string[];
  /** the visitor stopped the moving news text */
  newsPaused: boolean;
  /** the step the hologram is showing; written by holo.ts only */
  holoStep: number;
  holoPlaying: boolean;
  holoLevel: "simple" | "technical";
}

const initial: WorkspaceState = {
  mode: "pending",
  ready: false,
  camera: "free",
  focus: null,
  hovered: null,
  openProject: null,
  lampOn: false,
  flags: [],
  newsPaused: false,
  holoStep: 0,
  holoPlaying: true,
  holoLevel: "simple",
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

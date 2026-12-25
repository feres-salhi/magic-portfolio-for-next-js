// Flag state: the store, mirrored in localStorage.
import { flagById, parseFlags } from "@/state/flags";
import { getState, setState } from "@/state/store";

const KEY = "flags";
export const FLAG_EVENT = "flagclick";

export function loadFlags() {
  try {
    setState({ flags: parseFlags(localStorage.getItem(KEY)) });
  } catch {
    // storage blocked: the game lasts for this page only
  }
}

export function capture(id: string) {
  if (!flagById(id)) return;
  const { flags } = getState();
  const fresh = !flags.includes(id);
  if (fresh) {
    setState({ flags: [...flags, id] });
    try {
      localStorage.setItem(KEY, JSON.stringify(getState().flags));
    } catch {
      // as above
    }
  }
  dispatchEvent(new CustomEvent(FLAG_EVENT, { detail: { id, fresh } }));
}

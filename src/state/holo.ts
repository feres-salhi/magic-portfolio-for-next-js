// The one clock of the holograms. The scene, the paragraph, the labels and the dots all read it; nothing else keeps time.
import { stepSeconds, type Step, type Story, storyOf } from "../content/holograms.ts";
import { getState, setState } from "./store.ts";

export interface Cue {
  step: Step;
  index: number;
  /** seconds since the step began, and how long it lasts */
  s: number;
  d: number;
  level: "simple" | "technical";
}

/** Where a still picture of a step is taken: everything in the step has happened by then. */
const STILL = 0.82;

let story: Story | undefined;
let index = 0;
let s = 0;
let autoplay = true;
const listeners = new Set<() => void>();

export function onTick(cb: () => void): () => void {
  listeners.add(cb);
  return () => void listeners.delete(cb);
}
/** 0..1 within the current step, for the progress dot */
export const progress = () => (story ? s / stepSeconds(story.steps[index]) : 0);

export function cueAt(of: Story): Cue {
  const i = of === story ? index : 0;
  return { step: of.steps[i], index: i, s: of === story ? s : 0, d: stepSeconds(of.steps[i]), level: getState().holoLevel };
}

function publish() {
  setState({ holoStep: index });
  for (const l of listeners) l();
}

/** Follow the focused item; a newly opened story starts at its beginning. */
export function openStory(focus: string | null, reduced: boolean) {
  const next = storyOf(focus);
  if (next === story) return;
  story = next;
  index = 0;
  autoplay = !reduced;
  s = next && reduced ? stepSeconds(next.steps[0]) * STILL : 0;
  setState({ holoPlaying: autoplay });
  publish();
}

export function tick(dt: number) {
  if (!story || !getState().holoPlaying) return;
  s += dt;
  const d = stepSeconds(story.steps[index]);
  if (s >= d) {
    s -= d;
    index = (index + 1) % story.steps.length;
  }
  publish();
}

/** Go to a step (it wraps around). Paused, the picture shows the step's action already done. */
export function seek(to: number, at?: number) {
  if (!story) return;
  const n = story.steps.length;
  index = ((to % n) + n) % n;
  s = stepSeconds(story.steps[index]) * (at ?? (getState().holoPlaying ? 0 : STILL));
  publish();
}
export const skipStep = (by: number) => seek(index + by);
export const togglePlay = () => setState({ holoPlaying: !getState().holoPlaying });

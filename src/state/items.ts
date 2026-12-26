import { stories } from "../content/holograms";
import { achievements } from "../content/profile";
import { bySlug, projects } from "../content/projects";

/** Everything in the room that can be clicked. `id` is also the URL hash and the id of its text section. */
export interface Item {
  id: string;
  /** node in room.glb: +Z faces the viewer, userData.w and .h give its size in metres */
  node: string;
  label: string;
  /** shown over the item instead of the label */
  tag?: string;
  /** the [data-screen] element that is laid over this item when the camera has arrived */
  screen?: "monitor" | "laptop" | "phone" | "news" | "notebook";
}

export const ITEMS: readonly Item[] = [
  { id: "projects", node: "screen_monitor", label: "Projects", screen: "monitor" },
  { id: "news", node: "screen_news", label: "Security and AI news", screen: "news" },
  { id: "skills", node: "screen_laptop", label: "Skills", screen: "laptop" },
  { id: "contact", node: "screen_phone", label: "Contact", screen: "phone" },
  { id: "about", node: "screen_notebook", label: "About me", screen: "notebook" },
  { id: "hardware", node: "bench", label: "Hardware" },
  { id: "library", node: "library", label: "Library" },
  ...projects.map((p) => ({ id: `book-${p.slug}`, node: `book_${p.slug}`, label: `Book: ${p.short}` })),
  { id: "achievements", node: "awards", label: "Achievements" },
  ...achievements.flatMap((a) => (a.id ? [{ id: `award-${a.id}`, node: `award_${a.id}`, label: a.title }] : [])),
  ...stories.map((s) => ({ id: `holo-${s.slug}`, node: `holo_${s.slug}`, label: `Hologram: ${bySlug(s.slug)!.short}`, tag: s.bait })),
  { id: "board", node: "board", label: "AgentWarden architecture" },
];

export const itemById = (id: string | null) => ITEMS.find((i) => i.id === id);

/** Clickable, but switches instead of zooming. */
export const LAMP = { id: "lamp", node: "lamp", label: "Bench lamp" } as const;

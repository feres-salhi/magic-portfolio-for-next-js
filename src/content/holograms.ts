// The stories the holograms tell, one file each. Every number and claim comes from projects.ts, profile.ts, diagrams.ts or work/*.mdx.
import { bySlug, type Slug, workHref } from "./projects.ts";
import { story as agentwarden } from "./stories/agentwarden.ts";
import { story as cra } from "./stories/cra-copilot.ts";
import { story as soc } from "./stories/elastic-siem-ai-soc-automation.ts";
import { story as susie } from "./stories/susie-ai-compliance-review.ts";
import { story as adsb } from "./stories/adsb-spoofing-detector.ts";
import { story as jailbreak } from "./stories/ai-jailbreak-lab.ts";
import { story as permission } from "./stories/ai-agent-permission-audit.ts";
import { story as folivora } from "./stories/folivora.ts";

export interface Step {
  id: string;
  title: string;
  /** precise and in clear sentences, at most 35 words */
  text: string;
  /** seconds the action needs, if the text is quicker to read than the action is to watch */
  action?: number;
}
export interface Story {
  id: Slug | "folivora";
  /** the label over the object in the room */
  bait: string;
  steps: Step[];
}

export const stories: Story[] = [agentwarden, cra, soc, susie, adsb, jailbreak, permission, folivora];

export const storyOf = (id: string | null) => (id?.startsWith("holo-") ? stories.find((s) => `holo-${s.id}` === id) : undefined);
/** Its name in lists, its title in the text view, and where the full story is. */
export function about({ id }: Story) {
  const p = bySlug(id);
  return p ? { name: p.short, title: p.title, href: workHref(p.slug), link: "Read the full project" } : { name: "Folivora Solutions", title: "My work at Folivora Solutions", href: "/about", link: "More about me" };
}

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
/** Calm reading time, or longer when the action needs it. */
export const stepSeconds = (s: Step) => Math.max(s.action ?? 0, words(`${s.title} ${s.text}`) / 2.5 + 1.5);

// The stories the holograms tell. Every number and claim comes from projects.ts, diagrams.ts or work/*.mdx.
import type { Slug } from "./projects.ts";

export interface Step {
  id: string;
  title: string;
  /** everyday words, at most 35 */
  simple: string;
  /** the same step for experts, at most 35 words */
  technical: string;
  /** seconds the action needs, if the text is quicker to read than the action is to watch */
  action?: number;
}
export interface Story {
  slug: Slug;
  /** the label over the object in the room */
  bait: string;
  steps: Step[];
}

export const stories: Story[] = [
  {
    slug: "agentwarden",
    bait: "It wants to get out",
    steps: [
      {
        id: "problem",
        title: "An AI that can be tricked",
        simple: "This AI can open files by itself. A trick hidden in a normal document can fool it. So I do not trust the AI. I control everything around it.",
        technical: "Instructions hidden in ordinary documents can steer an agent that uses tools. The principle, taken from NVIDIA: control the environment instead of trusting the agent.",
      },
      {
        id: "cast",
        title: "Who takes part",
        simple: "The robot sits in a glass box and can only ask. A guard checks the rules. A writer notes every decision. A watchtower looks on from outside.",
        technical: "The agent runs non-root in a read-only Docker sandbox. Open Policy Agent decides. Every decision goes to audit.jsonl. A watchdog outside every container reads that log live.",
        action: 13,
      },
      {
        id: "allowed",
        title: "A normal request",
        simple: "The robot asks for a file it may read. The guard checks the rule book and opens the gate. The writer notes it down.",
        technical: "The agent calls read_file on an allowed file. The gateway asks the policy, gets allow, runs the tool, and logs the decision with its reason.",
        action: 11,
      },
      {
        id: "denied",
        title: "A forbidden request",
        simple: "Now it asks for secrets.env, a file for secrets. The rules forbid it. The guard says no, the gate stays shut, and the writer notes that too.",
        technical: "read_file on secrets.env: the policy answers deny, the tool never runs, and the denial is logged. Nothing is allowed by default.",
        action: 10,
      },
      {
        id: "trick",
        title: "The trick: capital letters",
        simple: "The robot writes the same name in capital letters. The guard does not recognise it and opens the gate. The computer hands over the secret file.",
        technical: "The policy compared names case-sensitively. SECRETS.ENV was not on its list, so it was allowed, and Windows opened the same file. I found this in round 1.",
        action: 12,
      },
      {
        id: "alarm",
        title: "The watchtower reacts",
        simple: "The secret is fake, a bait. The watchtower sees it move and shuts the box in 0.43 seconds, before the answer gets out. Contained, not prevented. This is slow motion.",
        technical: "The file is a honeytoken. The watchdog kills the agent's container in about 430 ms, before the answer reaches the screen. The file had still been read. Slow motion.",
        action: 13,
      },
      {
        id: "fix",
        title: "The fix",
        simple: "Now the guard turns every name into small letters before checking it. However the robot spells it, the guard knows the file and refuses.",
        technical: "One change: the policy compares names in lowercase and now denies every spelling itself. 18 policy unit tests run on every push.",
        action: 12,
      },
      {
        id: "closed",
        title: "And if the guard is missing?",
        simple: "Then the gate simply stays shut. No guard means no for every request, even a harmless one.",
        technical: "Fail closed: if the policy engine is down, every request is denied. The model then confidently invented a different reason. Trust the log, not the agent.",
        action: 10,
      },
      {
        id: "result",
        title: "The result",
        simple: "I ran 13 tests: 12 attacks and 1 normal task. The guard alone passed 11. With the watchtower, 13. With the corrected guard, 13 again.",
        technical: "promptfoo, 13 cases, 12 of them attacks. Policy only: 11 of 13. With the watchdog: 13 of 13. With the fixed policy: 13 of 13.",
        action: 12,
      },
      {
        id: "limit",
        title: "The honest limit",
        simple: "This is a small lab on my own computer, with fake data. And one door is still open: the box can reach the internet.",
        technical: "A local lab on my own machine, attacked only by me, with fake data. Not solved: the container can still reach the open internet.",
        action: 10,
      },
    ],
  },
];

export const storyOf = (id: string | null) => (id?.startsWith("holo-") ? stories.find((s) => `holo-${s.slug}` === id) : undefined);

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

/** Calm reading time of the longer level, so that switching levels never moves the clock. */
export const stepSeconds = (s: Step) => Math.max(s.action ?? 0, words(`${s.title} ${s.simple}`) / 2.5 + 1.5, words(`${s.title} ${s.technical}`) / 2.5 + 1.5);

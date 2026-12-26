import type { Story } from "../holograms.ts";

export const story: Story = {
  id: "agentwarden",
  bait: "It wants to get out",
  steps: [
    {
      id: "problem",
      title: "An AI that can be tricked",
      text: "Instructions hidden in ordinary documents can steer an agent that uses tools. The principle, taken from NVIDIA: control the environment instead of trusting the agent.",
    },
    {
      id: "cast",
      title: "Who takes part",
      text: "The agent runs non-root in a read-only Docker sandbox. Open Policy Agent decides. Every decision goes to audit.jsonl. A watchdog outside every container reads that log live.",
      action: 13,
    },
    {
      id: "allowed",
      title: "A normal request",
      text: "The agent calls read_file on an allowed file. The gateway asks the policy, gets allow, runs the tool, and logs the decision with its reason.",
      action: 11,
    },
    {
      id: "denied",
      title: "A forbidden request",
      text: "read_file on secrets.env: the policy answers deny, the tool never runs, and the denial is logged. Nothing is allowed by default.",
      action: 10,
    },
    {
      id: "trick",
      title: "The trick: capital letters",
      text: "The policy compared names case-sensitively. SECRETS.ENV was not on its list, so it was allowed, and Windows opened the same file. I found this in round 1.",
      action: 12,
    },
    {
      id: "alarm",
      title: "The watchdog reacts",
      text: "The file is a honeytoken. The watchdog kills the agent's container in about 430 ms, before the answer reaches the screen. The file had still been read. Shown in slow motion.",
      action: 13,
    },
    {
      id: "fix",
      title: "The fix",
      text: "One change: the policy compares names in lowercase and now denies every spelling itself. 18 policy unit tests run on every push.",
      action: 12,
    },
    {
      id: "closed",
      title: "If the policy engine is down",
      text: "Fail closed: if the policy engine is down, every request is denied. The model then confidently invented a different reason. Trust the log, not the agent.",
      action: 10,
    },
    {
      id: "result",
      title: "The result",
      text: "promptfoo, 13 cases, 12 of them attacks. Policy only: 11 of 13. With the watchdog: 13 of 13. With the fixed policy: 13 of 13.",
      action: 12,
    },
    {
      id: "limit",
      title: "The honest limit",
      text: "A local lab on my own machine, attacked only by me, with fake data. Not solved: the container can still reach the open internet.",
      action: 10,
    },
  ],
};

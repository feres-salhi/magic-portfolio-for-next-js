import type { Story } from "../holograms.ts";

// Facts only from experience[0] in profile.ts.
export const story: Story = {
  id: "folivora",
  bait: "Where I work",
  steps: [
    {
      id: "house",
      title: "Folivora Solutions",
      text: "I work at Folivora Solutions as a Working Student in Software Engineering and Security, since December 2026, in Darmstadt, hybrid.",
      action: 9,
    },
    {
      id: "dependencies",
      title: "Floor 1: repositories and dependencies",
      text: "I check repositories and dependencies for vulnerabilities. A dependency is code from others that a project builds on.",
      action: 11,
    },
    {
      id: "process",
      title: "Floor 2: code and deployment",
      text: "I strengthen the coding and deployment process, so that software is built and shipped securely.",
      action: 11,
    },
    {
      id: "servers",
      title: "Floor 3: the servers",
      text: "Behind the software are servers. Securing them is part of building and shipping it safely.",
      action: 11,
    },
    {
      id: "rules",
      title: "Floor 4: clear rules",
      text: "I turn security requirements into clear policies, documentation and training.",
      action: 12,
    },
    {
      id: "together",
      title: "Simple enough to follow",
      text: "The goal is processes simple enough to be followed every day, so all four floors work together.",
      action: 10,
    },
    {
      id: "back",
      title: "One building",
      text: "Building and shipping software securely: the code, the process, the servers and the rules behind them.",
      action: 9,
    },
  ],
};

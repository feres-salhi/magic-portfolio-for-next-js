import type { Story } from "../holograms.ts";

export const story: Story = {
  id: "elastic-siem-ai-soc-automation",
  bait: "Something just happened",
  steps: [
    { id: "problem", title: "Notice it quickly", text: "A company must notice quickly when someone behaves like an attacker on its server. I built a small Security Operations Center (SOC) in the cloud.", action: 9 },
    { id: "cast", title: "Who takes part", text: "A Windows Server 2025 on AWS in Frankfurt, watched by Elastic's agent. Elastic Security with my rule, a Tines automation, an AI that writes, and an analyst.", action: 13 },
    { id: "normal", title: "Normal activity", text: "What the server does flows out as events, about 1,000 in the first 15 minutes. Normal activity passes my rule without raising an alert.", action: 10 },
    { id: "detect", title: "One command turns red", text: "I ran whoami (\"who am I?\"), often an attacker's first command. My rule process.name : \"whoami.exe\" (MITRE ATT&CK T1033) catches it and raises an alert.", action: 12 },
    { id: "triage", title: "The alert travels", text: "A webhook hands the alert to Tines. An AI writes a short summary, and Tines emails it to the analyst within a few minutes, with no manual step.", action: 13 },
    { id: "double", title: "Weakness: two alerts", text: "One command raised two alerts, at process start and process end. In a real SOC that noise tires analysts, so rules must match how data is recorded.", action: 11 },
    { id: "poison", title: "Weakness: a word that lies", text: "In a fake test alert, the note \"TEST\" made the AI call it harmless. Text inside an alert can steer an AI.", action: 11 },
    { id: "fix", title: "The AI only writes", text: "So the AI gets no tools: it can only write. Its input is treated as untrusted, and the analyst decides what happens.", action: 10 },
    { id: "result", title: "The result", text: "From running the command to the emailed summary with no manual step. It named the correct host, user, time and technique, and suggested next steps.", action: 11 },
    { id: "limit", title: "The honest limit", text: "One server, one rule, a trial licence. Remote access was limited to my IP address, and the operating system was not hardened.", action: 10 },
  ],
};

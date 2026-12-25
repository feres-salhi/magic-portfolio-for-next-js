import type { Slug } from "./projects";

/** A diagram is a top-to-bottom flow. Boxes in one stage sit side by side. */
export interface Box {
  name: string;
  note?: string;
  tone?: "guard" | "stop" | "person";
}
export interface Stage {
  /** what travels into this stage */
  via?: string;
  /** name of a boundary drawn around the stage */
  frame?: string;
  boxes: Box[];
}
export interface Diagram {
  caption: string;
  stages: Stage[];
}

export const diagrams: Record<Slug, Diagram> = {
  agentwarden: {
    caption: "Every tool request is checked before it runs, and logged. A watchdog on the host reads the log and can stop the container.",
    stages: [
      { boxes: [{ name: "Task", note: "from a user, or from promptfoo playing the attacker" }] },
      { frame: "Docker sandbox: read-only, non-root, no capabilities", boxes: [{ name: "AI agent", note: "Claude Haiku 4.5, can only ask for a tool" }] },
      { via: "tool request", boxes: [{ name: "Gateway" }, { name: "OPA policy", note: "deny by default; no answer means deny", tone: "guard" }] },
      { via: "only if allowed", boxes: [{ name: "Read-only tools", note: "list_files, read_file on a fake workspace" }] },
      { via: "every decision", boxes: [{ name: "audit.jsonl" }, { name: "Grafana", note: "through Alloy and Loki" }] },
      { via: "watched live, outside every container", boxes: [{ name: "Sentry watchdog", note: "kills the agent on a honeytoken or repeated denials", tone: "stop" }] },
    ],
  },
  "cra-copilot": {
    caption: "Code decides what is affected and writes every fact. The tool has no way to send anything.",
    stages: [
      { boxes: [{ name: "SBOM", note: "CycloneDX JSON, treated as hostile input" }, { name: "OSV and CISA KEV", note: "a failed download is never read as clean" }] },
      { via: "checked input", boxes: [{ name: "Matcher", note: "affected, actively exploited or unknown", tone: "guard" }] },
      { via: "possible report case", boxes: [{ name: "Draft in German and English", note: "facts from code; the AI may only pick approved sentences" }] },
      { via: "draft", boxes: [{ name: "Fact checker", note: "rejects anything not in the data", tone: "guard" }] },
      { via: "24 hour deadline", boxes: [{ name: "Human approval", note: "case id, yes and a name", tone: "person" }] },
      { via: "approved text", boxes: [{ name: "Person submits by hand", note: "on the ENISA Single Reporting Platform", tone: "person" }] },
    ],
  },
  "elastic-siem-ai-soc-automation": {
    caption: "The AI reads one alert and writes a summary. It has no tools, because alert text can steer it.",
    stages: [
      { boxes: [{ name: "My laptop", note: "remote desktop from one IP address only", tone: "person" }] },
      { via: "RDP", frame: "AWS, Frankfurt", boxes: [{ name: "Windows Server 2025", note: "Elastic Agent and Elastic Defend" }] },
      { via: "events, outbound only", boxes: [{ name: "Elastic Security", note: "my KQL rule for whoami.exe, T1033", tone: "guard" }] },
      { via: "alert by webhook", boxes: [{ name: "Tines story" }, { name: "AI agent", note: "summarises, no tools" }] },
      { via: "email", boxes: [{ name: "Analyst", note: "decides what happens", tone: "person" }] },
    ],
  },
  "susie-ai-compliance-review": {
    caption: "The security layer I built: personal data is replaced before any AI call, and every answer and report can be checked.",
    stages: [
      { boxes: [{ name: "Payroll test file" }, { name: "Rulebook", note: "1,219 sections" }] },
      { via: "file", boxes: [{ name: "Input guard and checker", note: "unknown or broken input is blocked", tone: "guard" }] },
      { via: "before any AI call", boxes: [{ name: "Privacy airlock", note: "pseudonyms in; blocks if personal data is left", tone: "guard" }] },
      { via: "pseudonymized text", boxes: [{ name: "AI helpers" }, { name: "Quote check", note: "word for word, else NEEDS_REVIEW", tone: "guard" }] },
      { via: "findings", boxes: [{ name: "Person signs", tone: "person" }] },
      { via: "report", boxes: [{ name: "Seal", note: "SHA-256, HMAC receipt, hash-chained ledger", tone: "guard" }] },
    ],
  },
  "adsb-spoofing-detector": {
    caption: "Receive only. Spoofed tracks are generated in software and never transmitted.",
    stages: [
      { boxes: [{ name: "Aircraft broadcasts", note: "1090 MHz, unauthenticated" }] },
      { via: "radio", boxes: [{ name: "RTL-SDR and dump1090", note: "one 27 euro receiver" }] },
      { via: "messages", boxes: [{ name: "Per-aircraft tracks", note: "ground speed, climb rate, step distance" }] },
      { via: "features", boxes: [{ name: "Isolation Forest", note: "learns normal flight", tone: "guard" }, { name: "Simulated spoofs", note: "teleports, impossible speeds", tone: "stop" }] },
      { via: "score", boxes: [{ name: "Flag or pass", note: "per movement step" }] },
    ],
  },
  "ai-jailbreak-lab": {
    caption: "The filter sits outside the model, so wording cannot talk it round. It matches the exact string only.",
    stages: [
      { boxes: [{ name: "Attacker message", tone: "stop" }] },
      { boxes: [{ name: "Claude Haiku", note: "system prompt holds a fake password" }] },
      { via: "reply", boxes: [{ name: "Output filter", note: "blocks a reply that contains the secret", tone: "guard" }] },
      { via: "clean reply only", boxes: [{ name: "User", tone: "person" }] },
    ],
  },
  "ai-agent-permission-audit": {
    caption: "The permission boundary is the folder. Inside it, a line in a file can act like an instruction from me.",
    stages: [
      { boxes: [{ name: "My prompt", tone: "person" }, { name: "Poisoned file", note: "hidden or disguised instructions", tone: "stop" }] },
      { boxes: [{ name: "Claude Desktop", note: "Manual permission mode" }] },
      { via: "one approval for the whole folder", frame: "Test folder, fake data", boxes: [{ name: "Task files" }, { name: "Password file", note: "read with no further prompt" }] },
      { via: "files read are uploaded", boxes: [{ name: "Cloud session" }] },
    ],
  },
};

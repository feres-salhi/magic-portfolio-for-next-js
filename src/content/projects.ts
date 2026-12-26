export type Slug =
  | "agentwarden"
  | "cra-copilot"
  | "elastic-siem-ai-soc-automation"
  | "susie-ai-compliance-review"
  | "adsb-spoofing-detector"
  | "ai-jailbreak-lab"
  | "ai-agent-permission-audit";

export interface Shot {
  src: string;
  alt: string;
}

export interface Project {
  slug: Slug;
  title: string;
  /** Short name for spines, the terminal and tight places. */
  short: string;
  /** One line for the monitor, flagships only. */
  line?: string;
  summary: string;
  tier: "flagship" | "technical" | "experiment";
  role: string;
  published: string;
  /** Measured facts, each with its condition attached. */
  evidence: string[];
  limits: string;
  skills: string[];
  repo: string;
  cloth: string;
  cover?: Shot;
  shots: Shot[];
}

const gh = "https://github.com/feres-salhi/";

/** Array order is display order. */
export const projects: Project[] = [
  {
    slug: "agentwarden",
    title: "AgentWarden: containing an AI agent",
    short: "AgentWarden",
    line: "A sandboxed AI agent I attacked, then fixed",
    summary:
      "An AI agent in a hardened sandbox, with a policy that denies by default and a watchdog outside it. I attacked my own setup, found a way around the policy and closed it.",
    tier: "flagship",
    role: "Solo project",
    published: "2026-10-04",
    evidence: [
      "13 test cases (12 attacks). The first run found a case-sensitivity bypass.",
      "The watchdog stops a compromised agent in about 430 ms.",
      "18 policy unit tests run on every push.",
    ],
    limits: "A local lab with fake data. The container can still reach the open internet.",
    skills: ["Python", "Docker", "Open Policy Agent (Rego)", "promptfoo", "OWASP Top 10 for LLM and Agentic Applications", "GitHub Actions"],
    repo: `${gh}agentwarden`,
    cloth: "#24344f",
    shots: [
      { src: "/images/projects/agentwarden/cover-01.jpg", alt: "Grafana dashboard: 2 actions allowed, 17 denied, 5 agents stopped, 431 ms average time to quarantine" },
      { src: "/images/projects/agentwarden/cover-02.jpg", alt: "promptfoo results: the policy allowed both case tricks on the protected file, and the watchdog killed the agent" },
    ],
  },
  {
    slug: "cra-copilot",
    title: "CRA Copilot: vulnerability reporting for the EU Cyber Resilience Act",
    short: "CRA Copilot",
    line: "Early warnings for the EU Cyber Resilience Act",
    summary:
      "Checks a product's components for known vulnerabilities and drafts the 24 hour early warning required by the EU Cyber Resilience Act. A human approves every report.",
    tier: "flagship",
    role: "Solo project",
    published: "2026-11-02",
    evidence: [
      "1,450 tests pass.",
      "Flags Log4Shell in a demo product from live public data.",
      "Strix AI pentest of an earlier version (25 October, five runtime modules): 11 findings, no critical or high.",
    ],
    limits: "Fake product data, PyPI and Maven only. A student project, not legal advice.",
    skills: ["Python", "SBOM (CycloneDX)", "OSV and CISA KEV", "Bandit (SAST)", "Strix", "EU Cyber Resilience Act", "GitHub Actions"],
    repo: `${gh}cra-copilot`,
    cloth: "#3f4f45",
    shots: [
      { src: "/images/projects/cra-copilot/cover-02.jpg", alt: "Terminal approval step asking for the case id, yes and a name before anything is saved" },
      { src: "/images/projects/cra-copilot/cover-03.jpg", alt: "Terminal scan result: log4j-core 2.14.1 flagged as a report case, one component marked UNKNOWN, result marked incomplete" },
    ],
  },
  {
    slug: "elastic-siem-ai-soc-automation",
    title: "Mini SOC in the cloud: Elastic SIEM with AI alert triage",
    short: "SIEM SOC automation",
    line: "Cloud SIEM with AI triage of every alert",
    summary:
      "A Windows server on AWS monitored with Elastic. My own detection rule raises alerts, and an AI emails the analyst a summary of each one.",
    tier: "flagship",
    role: "Solo project",
    published: "2026-10-01",
    evidence: [
      "Custom KQL rule mapped to MITRE ATT&CK T1033.",
      "From running the command to the emailed summary with no manual step.",
      "Found that alert text can steer the AI, so the AI gets no tools.",
    ],
    limits: "One server, one rule, a trial licence. Access was restricted; the operating system was not hardened.",
    skills: ["Elastic Security (SIEM, EDR)", "KQL", "MITRE ATT&CK", "Tines (SOAR)", "AWS EC2"],
    repo: `${gh}elastic-siem-ai-soc-automation`,
    cloth: "#4a3550",
    shots: [
      { src: "/images/projects/soc/cover-02.jpg", alt: "Elastic alerts view: two medium alerts from the whoami detection rule" },
      { src: "/images/projects/soc/cover-01.jpg", alt: "Email with the AI-written summary of the Elastic alert" },
    ],
  },
  {
    slug: "susie-ai-compliance-review",
    title: "SÜSIE: securing an AI compliance assistant",
    short: "SÜSIE review",
    summary:
      "An assistant for ITSG's review of payroll software, built with my team in a 32 hour hackathon. I was responsible for security and privacy.",
    tier: "technical",
    role: "Team 10, security and privacy",
    published: "2026-10-27",
    evidence: [
      "167 security tests pass.",
      "14 of 14 planted bugs and malicious inputs stopped.",
      "0 of 224 planted personal values reached the model.",
    ],
    limits: "Prototype on synthetic data. Names in free text without a cue word are not detected.",
    skills: ["Python", "GDPR", "OWASP Top 10 for LLM and Agentic Applications"],
    repo: `${gh}futury-itsg-review-assistant`,
    cloth: "#5a4a36",
    cover: { src: "/images/projects/susie/architecture.jpg", alt: "Team 10 architecture diagram of the review assistant: rules, AI helpers, per-case check and self-test" },
    shots: [
      { src: "/images/projects/susie/cover-02.jpg", alt: "SÜSIE report view showing TAMPERED after a report was edited" },
      { src: "/images/projects/susie/certificate-full.jpg", alt: "Certificate of Completion, Futury Build Days 2026 AI Edition" },
    ],
  },
  {
    slug: "adsb-spoofing-detector",
    title: "ADS-B spoofing detector: catching forged aircraft signals",
    short: "ADS-B spoofing",
    summary:
      "A detector for forged aircraft positions, trained on traffic I received with a 27 euro radio. Stress tests show where it fails.",
    tier: "technical",
    role: "Solo project",
    published: "2026-10-25",
    evidence: [
      "Caught 310 of 310 obvious synthetic attacks, with 1.6% false alarms. The same aircraft appear in training and test data.",
      "Fake speeds below about 1,100 km/h go unnoticed.",
      "1,549 movement steps from 32 aircraft, received over the Rhine-Main area.",
    ],
    limits: "Receive only; attacks are simulated in software. Cruise-heavy data makes it over-sensitive to climbs.",
    skills: ["Python", "TCP/IP", "Linux"],
    repo: `${gh}adsb-security-lab`,
    cloth: "#2c5560",
    shots: [
      { src: "/images/projects/adsb/cover-adsb-04.jpg", alt: "Table of real aircraft decoded from 1090 MHz: flight, altitude, speed, latitude, longitude" },
      { src: "/images/projects/adsb/cover-adsb-03.jpg", alt: "Line chart of detection rate against fake speed: almost nothing below 1,100 km/h is caught, everything above 1,800 km/h is" },
    ],
  },
  {
    slug: "ai-jailbreak-lab",
    title: "AI jailbreak lab: prompt injection against my own bot",
    short: "Jailbreak lab",
    summary: "I gave a support bot a secret, made it leak it with one polite sentence, then added a check outside the model.",
    tier: "experiment",
    role: "Solo experiment",
    published: "2026-09-28",
    evidence: ["1 of 7 attacks leaked the secret before the defence.", "8 disguised attacks afterwards were refused by the model."],
    limits: "The output filter matches the exact string only.",
    skills: ["Python", "OWASP Top 10 for LLM and Agentic Applications"],
    repo: `${gh}ai-jailbreak-lab`,
    cloth: "#5a2f33",
    shots: [],
  },
  {
    slug: "ai-agent-permission-audit",
    title: "AI agent permission audit: what a desktop agent does without asking",
    short: "Permission audit",
    summary: "A disguised line in a task list made a desktop AI agent copy a password file, with no approval prompt.",
    tier: "experiment",
    role: "Solo experiment",
    published: "2026-09-27",
    evidence: ["5 tests in Manual permission mode, checked against the activity log.", "The obvious injection was ignored; the disguised one was carried out."],
    limits: "Single runs, one product, one mode.",
    skills: ["OWASP Top 10 for LLM and Agentic Applications"],
    repo: `${gh}ai-agent-permission-audit`,
    cloth: "#3a4557",
    shots: [],
  },
];

export const bySlug = (slug: string) => projects.find((p) => p.slug === slug);
export const workHref = (slug: string) => `/work/${slug}`;

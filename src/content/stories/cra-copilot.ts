import type { Story } from "../holograms.ts";

export const story: Story = {
  id: "cra-copilot",
  bait: "24 hours to report",
  steps: [
    { id: "problem", title: "24 hours to report", text: "Since 11 September 2026, EU law (the Cyber Resilience Act) requires a manufacturer to send an early warning within 24 hours when a vulnerability in its product is actively exploited.", action: 10 },
    { id: "cast", title: "Who takes part", text: "A fictional smart thermostat, its software ingredient list (SBOM), and two public sources: OSV for known vulnerabilities, CISA KEV for exploited ones. I wrote the tool in Python.", action: 13 },
    { id: "safe", title: "No known match", text: "The tool treats the SBOM as hostile input, then looks up each component. For this one both sources answer and list nothing: no known vulnerability.", action: 11 },
    { id: "unknown", title: "Unknown is not safe", text: "A component without an identifier cannot be looked up. It is marked UNKNOWN for a person to check, and is never shown as safe.", action: 10 },
    { id: "incomplete", title: "A download fails", text: "If a download fails or stops halfway, the tool reports RESULT INCOMPLETE. It never says that nothing was found.", action: 10 },
    { id: "hit", title: "Log4Shell", text: "log4j-core 2.14.1 matches Log4Shell (CVE-2021-44228), listed as exploited. A person enters when the company became aware, and only then the 24 hour clock runs.", action: 13 },
    { id: "draft", title: "A draft nobody can invent", text: "Code writes every fact into a German and English draft. The AI may only choose approved whole sentences, and a fact checker rejects anything not in the data.", action: 14 },
    { id: "approve", title: "A person decides", text: "Approval needs the case ID, \"yes\" and a name. Then a person submits the report by hand. The code has no function that could send anything.", action: 13 },
    { id: "fix", title: "Silence looked safe", text: "Weakness: a Log4j name in an unusual spelling got no answer from OSV and looked clean. A Strix AI pentest showed it. Now it is UNKNOWN.", action: 12 },
    { id: "result", title: "The result", text: "1,450 tests pass and it checks every 4 hours. A Strix pentest of an earlier version found 11 issues, none critical or high.", action: 11 },
    { id: "limit", title: "The honest limit", text: "Fake product data, PyPI and Maven components only, and whoever can write to that computer is trusted. A student project, not legal advice.", action: 11 },
  ],
};

import type { Story } from "../holograms.ts";

export const story: Story = {
  id: "susie-ai-compliance-review",
  bait: "Who changed this report?",
  steps: [
    {
      id: "problem",
      title: "Private data meets AI",
      text: "Payroll software must pass ITSG's system review before it may send social insurance data. AI can help, but personal data must not reach it, and its answers must be provable.",
      action: 10,
    },
    {
      id: "cast",
      title: "A team, and my part",
      text: "Team 10 built this assistant in a 32 hour hackathon. My part was security and privacy: an input guard, checked quotes, a privacy airlock and a report seal.",
      action: 11,
    },
    {
      id: "guard",
      title: "Broken input stops here",
      text: "An allowlist guard blocks unknown fields, invalid formats and broken input before anything else runs. Deterministic rule checks then test the DTA EEL message flow.",
      action: 11,
    },
    {
      id: "airlock",
      title: "The privacy airlock",
      text: "Before any AI call, social insurance numbers, names, IBANs and other personal data become pseudonyms. If anything is left, the call is blocked.",
      action: 12,
    },
    {
      id: "quote",
      title: "Quote it or ask",
      text: "The assistant searches 1,219 rulebook sections. Every quote is compared word for word. An answer that cannot be proven goes to a person as NEEDS_REVIEW.",
      action: 13,
    },
    {
      id: "seal",
      title: "Sign, then seal",
      text: "A person approves. The report gets a SHA-256 fingerprint, an HMAC receipt and an entry in a hash-chained ledger. Unchanged, it reads GENUINE.",
      action: 11,
    },
    {
      id: "tamper",
      title: "One digit changed",
      text: "Edit one digit later and the seal breaks: the report shows TAMPERED. A test run that was never handed in shows NEVER SUBMITTED.",
      action: 13,
    },
    {
      id: "flaw",
      title: "The leak I fixed",
      text: "My first privacy leak test caught 18 of 19 planted values: one leaked. I fixed the detection. It now leaks 0 of 224 values.",
      action: 12,
    },
    {
      id: "result",
      title: "The result",
      text: "167 security tests pass. An attack suite of 10 software bugs and 4 malicious inputs: 14 of 14 stopped, with no false alarms.",
      action: 11,
    },
    {
      id: "limit",
      title: "The honest limit",
      text: "Synthetic data only. Names in free text without a cue such as \"Herr\" are not detected. The seal proves no later change, not correct output.",
      action: 11,
    },
  ],
};

export const SITE = "https://www.faressalhi.com";
export const CV = "/Fares_Salhi_CV.pdf";

export const person = {
  name: "Fares Salhi",
  role: "Working Student, Software Engineering and Security",
  employer: "Folivora Solutions",
  city: "Darmstadt, Germany",
  email: "feressalhi425@gmail.com",
  github: "https://github.com/feres-salhi",
  linkedin: "https://www.linkedin.com/in/fares-salhi-03b53530a",
  instagram: "https://www.instagram.com/faresaisec",
  languages: ["German (C1)", "English (C1)", "French (C1)"],
  line: "I build software, attack it, fix what breaks and keep the evidence.",
};

export const experience = [
  {
    org: "Folivora Solutions",
    role: "Working Student, Software Engineering and Security",
    when: "Since December 2026, Darmstadt, hybrid",
    points: [
      "Building and shipping software securely: checking repositories and dependencies for vulnerabilities, strengthening the coding and deployment process, and securing the servers behind it.",
      "Turning security requirements into clear policies, documentation and training, with processes simple enough to be followed every day.",
    ],
  },
  {
    org: "Hacker Contest, usd AG and TU Darmstadt",
    role: "Participant, penetration testing",
    when: "Winter semester 2026/27, Darmstadt",
    points: [
      "Admitted through a solo entrance challenge: a forensic report in German on a tampered electronic passport. I uncovered hidden data, decrypted a concealed message and documented 16 vulnerabilities in the verification code, several of them proven with my own scripts.",
      "This semester: testing in the usd PentestLab and team research on vulnerabilities in open source software, with responsible disclosure.",
    ],
  },
];

export const education = [
  {
    name: "Technische Universität Darmstadt",
    detail: "B.Sc. Computer Science, since October 2025, expected 2028. Programming, algorithms and data structures, digital systems, logic and mathematics.",
  },
  {
    name: "INSAT, Tunis",
    detail: "Cycle Préparatoire (MPI), 2023 to 2024. Mathematics and physics, with algorithms, data structures and programming in C.",
  },
  { name: "Baccalauréat", detail: "2023, with honors, top 0.7% of students nationwide." },
];

export type AwardId = "hacker-contest" | "google-cyber" | "futury" | "gray-swan" | "bac";

export const achievements: {
  id: AwardId;
  title: string;
  by: string;
  when: string;
  detail: string;
  link?: { label: string; href: string };
}[] = [
  {
    id: "hacker-contest",
    title: "Hacker Contest, participant",
    by: "usd AG and TU Darmstadt",
    when: "Winter semester 2026/27",
    detail: "A practical penetration testing course, entered through a solo forensic challenge.",
    link: { label: "How admission worked, on usd HeroLab", href: "https://herolab.usd.de/en/write-up-registration-challenge-hacker-contest-winter-2026-27/" },
  },
  {
    id: "google-cyber",
    title: "Google Cybersecurity Professional Certificate",
    by: "Google, on Coursera",
    when: "November 2026",
    detail: "Courses with labs in SIEM, intrusion detection, Linux, SQL and Python for security. Code G82BV3VI0JGJ.",
    link: { label: "Verify on Coursera", href: "https://coursera.org/verify/professional-cert/G82BV3VI0JGJ" },
  },
  {
    id: "futury",
    title: "Futury Build Days 2026, AI Edition",
    by: "Futury, hessian.AI, MAINGAU and ITSG",
    when: "October 2026, Frankfurt",
    detail: "32 hour team hackathon. Certificate of Completion. Team 10, responsible for security and privacy.",
    link: { label: "View the certificate", href: "/images/projects/susie/certificate-full.jpg" },
  },
  {
    id: "gray-swan",
    title: "Gray Swan Arena, participant",
    by: "Gray Swan, online",
    when: "AI red teaming",
    detail: "Took part in the indirect prompt injection challenge: hiding instructions in content that AI agents read, to test whether they can be turned against their users.",
    link: { label: "About the arena", href: "https://app.grayswan.ai/arena" },
  },
  {
    id: "bac",
    title: "Baccalauréat with honors",
    by: "Tunisia",
    when: "2023",
    detail: "Top 0.7% of students nationwide.",
  },
];

/** `area` groups skills and names the folders under skills/ in the terminal. */
export const skills: Record<string, string[]> = {
  Programming: ["Java", "C", "Python"],
  Cybersecurity: ["Elastic Security (SIEM, EDR)", "KQL", "MITRE ATT&CK", "Bandit (SAST)", "Strix", "SBOM (CycloneDX)", "OSV and CISA KEV", "EU Cyber Resilience Act", "NIST CSF", "GDPR"],
  "AI-Security": ["promptfoo", "OWASP Top 10 for LLM and Agentic Applications"],
  Cloud: ["AWS EC2", "Tines (SOAR)"],
  Development: ["Git", "GitHub Actions", "Open Policy Agent (Rego)"],
  Tools: ["Docker", "Linux", "TCP/IP"],
};

export const profileText = [
  "I study computer science at TU Darmstadt and work at Folivora Solutions as a working student in software engineering and security.",
  "My focus is application security, vulnerability management, threat detection and the security of AI systems. I take part in the Hacker Contest by TU Darmstadt and usd AG, a practical penetration testing course.",
  "My projects are public on GitHub, with their documented findings and known limits.",
];

import { About, Blog, Gallery, Home, Newsletter, Person, Social, Work } from "@/types";

const person: Person = {
  firstName: "Fares",
  lastName: "Salhi",
  name: `Fares Salhi`,
  role: "Working Student, Software Engineering and Security",
  avatar: "/images/avatar.jpg",
  email: "feressalhi425@gmail.com",
  location: "Europe/Berlin",
  city: "Darmstadt, Germany",
  languages: ["German (C1)", "English (C1)", "French (C1)"],
  locale: "en",
};

const newsletter: Newsletter = {
  display: false,
  title: <>Subscribe to {person.firstName}'s Newsletter</>,
  description: <>My weekly newsletter about creativity and engineering</>,
};

const social: Social = [
  {
    name: "GitHub",
    icon: "github",
    link: "https://github.com/feres-salhi",
    essential: true,
  },
  {
    name: "LinkedIn",
    icon: "linkedin",
    link: "https://www.linkedin.com/in/fares-salhi-03b53530a",
    essential: true,
  },
  {
    name: "Instagram",
    icon: "instagram",
    link: "https://www.instagram.com/faresaisec",
    essential: true,
  },
  {
    name: "Email",
    icon: "email",
    link: `mailto:${person.email}`,
    essential: true,
  },
];

const home: Home = {
  path: "/",
  image: "/images/og/fares-salhi-portfolio-v3.jpg",
  label: "Home",
  title: `${person.name} | Software Engineering and Security`,
  description: `${person.name}, computer science student at TU Darmstadt and working student in software engineering and security`,
  headline: <>Software Engineering and Security</>,
  featured: {
    display: true,
    title: <strong>Working Student at Folivora Solutions</strong>,
    href: "/about#experience",
  },
  subline: (
    <>
      I'm {person.name}. I study computer science at TU Darmstadt and work at Folivora Solutions as
      a working student. I build software, attack it, fix what breaks and keep the evidence.
    </>
  ),
};

const about: About = {
  path: "/about",
  label: "About",
  title: `About ${person.name}`,
  description: `Meet ${person.name}, computer science student at TU Darmstadt and working student in software engineering and security`,
  tableOfContent: {
    display: true,
    subItems: false,
  },
  avatar: {
    display: true,
  },
  calendar: {
    display: false,
    link: "https://cal.com",
  },
  intro: {
    display: true,
    title: "Profile",
    description: (
      <>
        I study computer science at TU Darmstadt and work at Folivora Solutions as a working student
        in software engineering and security. My focus is application security, vulnerability
        management, threat detection and the security of AI systems. I also take part in the Hacker
        Contest by TU Darmstadt and usd AG, a practical penetration testing course. All projects
        are public on GitHub with tests, documented findings and known limits.
      </>
    ),
  },
  highlights: {
    display: true,
    items: [
      { value: "Folivora Solutions", label: "Working student, software engineering and security" },
      { value: "TU Darmstadt", label: "B.Sc. Computer Science, expected 2028" },
      { value: "Hacker Contest", label: "Penetration testing with usd AG and TU Darmstadt" },
      { value: "Certificate", label: "Google Cybersecurity Professional" },
    ],
  },
  facts: {
    display: true,
    items: [
      { label: "Work", value: "Working student, Folivora Solutions" },
      { label: "Studies", value: "B.Sc. Computer Science, TU Darmstadt (3rd semester)" },
      { label: "Pentesting", value: "Hacker Contest by TU Darmstadt and usd AG" },
      { label: "Focus", value: "Application security, security operations, AI security" },
    ],
  },
  cv: {
    display: true,
    label: "Download CV (PDF)",
    href: "/Fares_Salhi_CV.pdf",
  },
  projects: {
    display: true,
    title: "Projects",
  },
  languagesSection: {
    display: true,
    title: "Languages",
  },
  work: {
    display: true,
    title: "Experience",
    experiences: [
      {
        company: "Folivora Solutions",
        timeframe: "Since 12/2026, Darmstadt, hybrid",
        role: "Working Student, Software Engineering and Security",
        achievements: [
          <>
            Building and shipping software securely: checking repositories and dependencies for
            vulnerabilities, strengthening the coding and deployment process, and securing the
            servers behind it.
          </>,
          <>
            Turning security requirements into clear policies, documentation and training, with
            processes that stay simple enough to be followed every day.
          </>,
        ],
        images: [],
      },
      {
        company: "Hacker Contest, usd AG and TU Darmstadt",
        timeframe: "Winter semester 2026/27, Darmstadt",
        role: "Participant, Penetration Testing",
        achievements: [
          <>
            Admitted through a solo entrance challenge: a forensic report in German on a tampered
            electronic passport. Uncovered hidden data, decrypted a concealed message and documented
            16 vulnerabilities in the verification code, six of them proven with my own scripts.
          </>,
          <>
            This semester: testing in the usd PentestLab and team research on vulnerabilities in
            open source software, with responsible disclosure.
          </>,
        ],
        images: [],
      },
    ],
  },
  studies: {
    display: true,
    title: "Education",
    institutions: [
      {
        name: "Technische Universität Darmstadt",
        description: (
          <>
            B.Sc. Computer Science, since 10/2025, expected 2028. Programming, algorithms and data
            structures, digital systems, logic and mathematics.
          </>
        ),
      },
      {
        name: "INSAT, Tunis",
        description: (
          <>
            Cycle Préparatoire (MPI), 2023 to 2024. Intensive foundation in mathematics and physics,
            with algorithms, data structures and programming in C.
          </>
        ),
      },
      {
        name: "Baccalauréat",
        description: <>2023, with honors, top 0.7% of students nationwide.</>,
      },
    ],
  },
  participations: {
    display: true,
    title: "Competitions",
    items: [
      {
        name: "Futury Build Days 2026, AI Edition",
        timeframe: "Frankfurt",
        role: "Team 10, responsible for security and privacy",
        status: "Certificate of Completion",
        points: [
          <>
            32 hour team hackathon by Futury, hessian.AI, MAINGAU and ITSG. We built an AI assistant
            for ITSG's review of payroll software.
          </>,
          <>
            I built the input checks, the source verification for AI answers, the pseudonymization
            of personal data and the tamper detection for reports.
          </>,
        ],
        images: [
          {
            src: "/images/projects/susie/certificate-full.jpg",
            alt: "Certificate of Completion, Futury Build Days 2026 AI Edition",
            width: 16,
            height: 22.7,
          },
        ],
        link: { label: "Read the case study", href: "/work/susie-ai-compliance-review" },
        internal: true,
      },
      {
        name: "Gray Swan Arena, AI Red Teaming",
        timeframe: "Online",
        role: "Individual participant",
        points: [
          <>
            Took part in the indirect prompt injection challenge: hiding instructions in content
            that AI agents read, to test whether they can be turned against their users.
          </>,
        ],
        link: { label: "Gray Swan Arena", href: "https://app.grayswan.ai/arena" },
      },
    ],
  },
  outreach: {
    display: true,
    title: "Teaching",
    description: (
      <>
        I run @faresaisec on Instagram, where I explain AI security from the basics.
      </>
    ),
    link: {
      label: "@faresaisec on Instagram",
      href: "https://www.instagram.com/faresaisec",
    },
  },
  technical: {
    display: true,
    title: "Skills",
    skills: [
      {
        title: "Security Engineering",
        description: (
          <>
            Secure development, vulnerability and dependency management, code scanning, hardening
            and policies that deny by default.
          </>
        ),
        tags: [
          { name: "SBOM (CycloneDX)" },
          { name: "OSV and CISA KEV" },
          { name: "Bandit (SAST)" },
          { name: "Strix" },
          { name: "Docker" },
          { name: "Open Policy Agent (Rego)" },
        ],
        images: [],
      },
      {
        title: "Security Operations",
        description: (
          <>Monitoring, detection rules, alert triage and automation on a cloud SIEM.</>
        ),
        tags: [
          { name: "Elastic Security (SIEM, EDR)" },
          { name: "KQL" },
          { name: "MITRE ATT&CK" },
          { name: "Tines (SOAR)" },
          { name: "AWS EC2" },
        ],
        images: [],
      },
      {
        title: "AI Security",
        description: (
          <>Prompt injection testing, containment of AI agents and privacy checks before AI calls.</>
        ),
        tags: [
          { name: "promptfoo" },
          { name: "OWASP Top 10 for LLM and Agentic Applications" },
        ],
        images: [],
      },
      {
        title: "Security Fundamentals",
        description: <>Penetration testing, digital forensics, secure code review and regulation.</>,
        tags: [
          { name: "EU Cyber Resilience Act" },
          { name: "NIST CSF" },
          { name: "GDPR" },
          { name: "TCP/IP" },
          { name: "Linux" },
        ],
        images: [],
      },
      {
        title: "Programming and Tools",
        description: <>Java and C from university, Python in my projects.</>,
        tags: [
          { name: "Java" },
          { name: "C" },
          { name: "Python" },
          { name: "Git" },
          { name: "GitHub Actions" },
        ],
        images: [],
      },
    ],
  },
  certificates: {
    display: true,
    title: "Certificates",
    items: [
      {
        name: "Google Cybersecurity Professional Certificate",
        issuer: "Google",
        date: "11/2026",
        description: (
          <>
            Nine courses with labs in SIEM, intrusion detection, Linux, SQL and Python for security.
          </>
        ),
        link: {
          label: "Verify certificate",
          href: "https://coursera.org/verify/professional-cert/G82BV3VI0JGJ",
        },
      },
      {
        name: "Futury Build Days 2026, Certificate of Completion",
        issuer: "Futury, hessian.AI, MAINGAU and ITSG",
        date: "10/2026",
        description: <>32 hour AI hackathon, ITSG challenge.</>,
        link: { label: "View certificate", href: "/images/projects/susie/certificate-full.jpg" },
      },
    ],
  },
};

const blog: Blog = {
  path: "/blog",
  label: "Blog",
  title: "Writing about design and tech...",
  description: `Read what ${person.name} has been up to recently`,
  // Create new blog posts by adding a new .mdx file to app/blog/posts
  // All posts will be listed on the /blog route
};

const work: Work = {
  path: "/work",
  label: "Work",
  title: `Projects by ${person.name}`,
  description: `Security projects by ${person.name}, with code, tests and documented results`,
  // Create new project pages by adding a new .mdx file to app/blog/posts
  // All projects will be listed on the /home and /work routes
};

const gallery: Gallery = {
  path: "/gallery",
  label: "Gallery",
  title: `Photo gallery – ${person.name}`,
  description: `A photo collection by ${person.name}`,
  // Images by https://lorant.one
  // These are placeholder images, replace with your own
  images: [
    {
      src: "/images/gallery/horizontal-1.jpg",
      alt: "image",
      orientation: "horizontal",
    },
    {
      src: "/images/gallery/vertical-4.jpg",
      alt: "image",
      orientation: "vertical",
    },
    {
      src: "/images/gallery/horizontal-3.jpg",
      alt: "image",
      orientation: "horizontal",
    },
    {
      src: "/images/gallery/vertical-1.jpg",
      alt: "image",
      orientation: "vertical",
    },
    {
      src: "/images/gallery/vertical-2.jpg",
      alt: "image",
      orientation: "vertical",
    },
    {
      src: "/images/gallery/horizontal-2.jpg",
      alt: "image",
      orientation: "horizontal",
    },
    {
      src: "/images/gallery/horizontal-4.jpg",
      alt: "image",
      orientation: "horizontal",
    },
    {
      src: "/images/gallery/vertical-3.jpg",
      alt: "image",
      orientation: "vertical",
    },
  ],
};

export { person, social, newsletter, home, about, blog, work, gallery };

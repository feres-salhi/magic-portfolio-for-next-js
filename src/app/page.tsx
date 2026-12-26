import type { Metadata } from "next";
import { achievements, CV, education, person, profileText, skills } from "@/content/profile";
import { bySlug, projects, workHref } from "@/content/projects";
import { about, stories } from "@/content/holograms";
import { diagrams } from "@/content/diagrams";
import { Achievements, contacts, Education, Experience, Shelf } from "@/ui/blocks";
import { CopyEmail } from "@/ui/CopyEmail";
import { Diagram } from "@/ui/Diagram";
import { Desktop } from "@/ui/Desktop";
import { Header } from "@/ui/Header";
import { JsonLd, profilePage } from "@/ui/jsonld";
import { News } from "@/ui/News";
import { Notebook } from "@/ui/Notebook";
import { Phone } from "@/ui/Phone";
import { ProjectLink } from "@/ui/ProjectLink";
import { Stage } from "@/ui/Stage";
import { Terminal } from "@/ui/Terminal";
import type { TermData } from "@/ui/shell";
import { Picture } from "@/ui/Picture";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const [hello, focus, rest] = profileText;
const google = achievements.find((a) => a.id === "google-cyber")!.link!;

const terminalData: Omit<TermData, "sections" | "flags"> = {
  name: person.name,
  role: `${person.role}, ${person.employer}`,
  city: person.city,
  projects: projects.map(({ slug, title, summary, skills, repo }) => ({ slug, title, summary, skills, repo })),
  skills,
  files: {
    // key order is the order `ls` prints
    "about/about.txt": [person.line, ...profileText].join("\n"),
    ...Object.fromEntries(
      projects.map((p) => [`projects/${p.slug}.txt`, [p.title, p.summary, ...p.evidence, `Limits: ${p.limits}`, p.repo].join("\n")]),
    ),
    ...Object.fromEntries(Object.entries(skills).map(([area, list]) => [`skills/${area}/list.txt`, list.join("\n")])),
    "education/education.txt": education.map((e) => `${e.name}: ${e.detail}`).join("\n"),
    "education/certificates.txt": achievements.map((a) => `${a.title} (${a.when})`).join("\n"),
    "contact/contact.txt": contacts.map((c) => `${c.name}: ${c.label}`).join("\n"),
  },
  contacts: [...contacts.map((c) => ({ label: c.label, href: c.href })), { label: "CV (PDF)", href: CV }],
  verify: { label: google.href, href: google.href },
};

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`}>
      <div className="panel">
        <h2 id={`${id}-title`} tabIndex={-1}>
          {title}
        </h2>
        <div className="content">{children}</div>
      </div>
    </section>
  );
}

export default function Home() {
  const adsb = projects.find((p) => p.slug === "adsb-spoofing-detector")!;
  return (
    <>
      <JsonLd data={profilePage} />
      <Header />
      <Picture />
      <div className="loading">
        <p>The 3D room is loading. The text view is ready now.</p>
      </div>
      <Stage />
      <main id="main" tabIndex={-1} className="tour">
        <section id="arrival" aria-labelledby="arrival-title">
          <div className="panel">
            <h1 id="arrival-title" tabIndex={-1}>
              {person.name}
            </h1>
            <p className="role">
              {person.role} at {person.employer}. Computer science at TU Darmstadt.
            </p>
            <p className="profile">{person.line}</p>
            <ul className="proof">
              <li>
                <ProjectLink slug="agentwarden">Contained an AI agent, broke my own policy, fixed it</ProjectLink>
              </li>
              <li>
                <ProjectLink slug="cra-copilot">Built EU Cyber Resilience Act reporting with 1,450 tests</ProjectLink>
              </li>
              <li>
                <a href={google.href}>Google Cybersecurity Professional Certificate</a>
              </li>
            </ul>
            <p className="actions">
              <a className="primary" href={CV} download>
                Download CV
              </a>
              <a href={person.github}>GitHub</a>
              <a href="/about">Read as one page</a>
            </p>
          </div>
        </section>

        <Section id="intro" title="Where I work and study">
          <Experience />
          <h3>Education</h3>
          <Education />
        </Section>

        <Section id="projects" title="Projects">
          <p>Each one has its code, what was measured and where it falls short.</p>
          <Desktop />
        </Section>

        <Section id="holograms" title="How it works">
          <p>The same stories the holograms in the 3D room tell, step by step.</p>
          {stories.map((s) => (
            <details key={s.id} id={`holo-${s.id}`} className="story">
              <summary>{about(s).title}</summary>
              <ol>
                {s.steps.map((step) => (
                  <li key={step.id}>
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                  </li>
                ))}
              </ol>
              <p>
                <a href={about(s).href}>{about(s).link}</a>
              </p>
            </details>
          ))}
        </Section>

        <Section id="skills" title="Skills">
          <p className="howto">
            This terminal works. Try <code>ls</code>, <code>cd projects</code>, <code>cat agentwarden.txt</code> or{" "}
            <code>help</code>. Tab completes a half typed word.
          </p>
          <Terminal data={terminalData} />
          <dl className="skills">
            {Object.entries(skills).map(([area, list]) => (
              <div key={area}>
                <dt>{area.replace("-", " ")}</dt>
                <dd>{list.join(", ")}</dd>
              </div>
            ))}
          </dl>
          <p>Java and C come from university, Python from my projects.</p>
        </Section>

        <Section id="hardware" title="Hardware">
          <p className="note">Hardware projects are still underway.</p>
          <h3>
            <ProjectLink slug={adsb.slug}>{adsb.title}</ProjectLink>
          </h3>
          <p>
            The one project with a radio on the bench: an RTL-SDR receiver on 1090 MHz. It only receives. Nothing is ever
            transmitted.
          </p>
          <ul>
            {adsb.evidence.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Section>

        <Section id="library" title="Library">
          <p>One book per project. Each opens the full write-up.</p>
          <Shelf />
          <p>
            <a href="/work">All write-ups as a list</a>
          </p>
        </Section>

        <Section id="achievements" title="Achievements">
          <Achievements />
        </Section>

        <Section id="news" title="Security and AI news">
          <News />
        </Section>

        <Section id="board" title="AgentWarden architecture">
          <Diagram diagram={diagrams.agentwarden} label="How AgentWarden works" />
          <p className="actions">
            <a href="/work/agentwarden">Read the write-up</a>
            <ProjectLink slug="agentwarden">Open project</ProjectLink>
          </p>
        </Section>

        <Section id="contact" title="Contact">
          <p>
            Email is the fastest way to reach me: <a href={`mailto:${person.email}`}>{person.email}</a>
          </p>
          <p>
            <CopyEmail email={person.email} />
          </p>
          <Phone />
        </Section>

        <Section id="about" title="About me">
          <div className="me">
            <img className="portrait" src="/images/avatar.jpg" width={480} height={600} loading="lazy" alt="Portrait of Fares Salhi" />
            <div>
              <p className="lead">{hello}</p>
              <p>{rest}</p>
            </div>
          </div>
          <dl className="skills">
            <div>
              <dt>Focus</dt>
              <dd>{focus}</dd>
            </div>
            <div>
              <dt>Languages</dt>
              <dd>{person.languages.join(", ")}</dd>
            </div>
            <div>
              <dt>Links</dt>
              <dd className="actions">
                <a href="/about">Full profile on one page</a>
                <a href="/work">All projects</a>
                <a href={person.instagram}>@faresaisec on Instagram</a>
              </dd>
            </div>
          </dl>
          <Notebook />
        </Section>
      </main>
    </>
  );
}

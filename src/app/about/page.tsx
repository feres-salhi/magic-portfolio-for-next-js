import type { Metadata } from "next";
import { CV, person, profileText, skills } from "@/content/profile";
import { projects, workHref } from "@/content/projects";
import { Achievements, contacts, Education, Experience } from "@/ui/blocks";
import { JsonLd, profilePage } from "@/ui/jsonld";
import { SiteHeader } from "@/ui/SiteHeader";

export const metadata: Metadata = {
  title: "About",
  description: `Experience, education, certificates, skills and projects of ${person.name}, on one page.`,
  alternates: { canonical: "/about" },
};

export default function About() {
  return (
    <>
      <JsonLd data={profilePage} />
      <SiteHeader />
      <main className="paper">
        <div className="intro">
          <div>
            <h1>{person.name}</h1>
            <p className="lead">
              {person.role} at {person.employer}. {person.city}.
            </p>
            {profileText.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <p className="actions">
              <a className="primary" href={CV} download>
                Download CV
              </a>
              {contacts.map((c) => (
                <a key={c.name} href={c.href}>
                  {c.name}
                </a>
              ))}
            </p>
          </div>
          <img className="portrait" src="/images/avatar.jpg" width={480} height={600} alt="Portrait of Fares Salhi" />
        </div>
        <section id="experience">
          <h2>Experience</h2>
          <Experience />
        </section>
        <section id="projects">
          <h2>Projects</h2>
          <ul className="rows">
            {projects.map((p) => (
              <li key={p.slug}>
                <a href={workHref(p.slug)}>{p.title}</a>
                <span>{p.summary}</span>
              </li>
            ))}
          </ul>
        </section>
        <section id="skills">
          <h2>Skills</h2>
          <dl className="skills">
            {Object.entries(skills).map(([area, list]) => (
              <div key={area}>
                <dt>{area.replace("-", " ")}</dt>
                <dd>{list.join(", ")}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section id="education">
          <h2>Education</h2>
          <Education />
        </section>
        <section id="achievements">
          <h2>Certificates and competitions</h2>
          <Achievements />
        </section>
        <section id="languages">
          <h2>Languages and teaching</h2>
          <p>{person.languages.join(", ")}.</p>
          <p>
            I explain AI security from the basics as <a href={person.instagram}>@faresaisec</a> on Instagram.
          </p>
        </section>
      </main>
    </>
  );
}

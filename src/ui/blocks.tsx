import { achievements, education, experience, person } from "@/content/profile";
import { projects, workHref } from "@/content/projects";

/** Content blocks shared by the room and the conventional /about page. */
export function Experience({ level = "h3" }: { level?: "h2" | "h3" | "h4" }) {
  const H = level;
  return experience.map((job) => (
    <article key={job.org} className="job">
      <H>{job.org}</H>
      <p className="meta">
        {job.role}. {job.when}.
      </p>
      {job.points.map((p) => (
        <p key={p}>{p}</p>
      ))}
    </article>
  ));
}

export function Education() {
  return (
    <ul className="rows">
      {education.map((e) => (
        <li key={e.name}>
          <strong>{e.name}</strong>
          <span>{e.detail}</span>
        </li>
      ))}
    </ul>
  );
}

export function Achievements() {
  return (
    <ul className="rows awards">
      {achievements.map((a) => (
        <li key={a.title} id={a.id && `award-${a.id}`} tabIndex={a.id && -1}>
          <strong>{a.title}</strong>
          <span className="meta">
            {a.when}. {a.by}.
          </span>
          <span>{a.detail}</span>
          {a.link && <a href={a.link.href}>{a.link.label}</a>}
        </li>
      ))}
    </ul>
  );
}

export const contacts = [
  { label: person.email, href: `mailto:${person.email}`, name: "Email" },
  { label: "in/fares-salhi-03b53530a", href: person.linkedin, name: "LinkedIn" },
  { label: "github.com/feres-salhi", href: person.github, name: "GitHub" },
  { label: "@faresaisec", href: person.instagram, name: "Instagram" },
];

export function Shelf() {
  return (
    <ul className="shelf">
      {projects.map((p, i) => (
        <li key={p.slug} id={`book-${p.slug}`}>
          <a href={workHref(p.slug)} data-book={p.slug} style={{ "--cloth": p.cloth, "--h": `${[96, 90, 93, 82, 86, 74, 78][i]}%` } as React.CSSProperties}>
            <span>{p.short}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

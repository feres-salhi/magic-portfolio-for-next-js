import { CV, person } from "@/content/profile";

/** Header of the reading pages: plain links, no script. */
export function SiteHeader() {
  return (
    <header className="bar">
      <a className="brand" href="/">
        {person.name}
      </a>
      <nav aria-label="Site" className="site">
        <a href="/work">Projects</a>
        <a href="/about">About</a>
      </nav>
      <a className="cv" href={CV} download>
        Download CV
      </a>
    </header>
  );
}

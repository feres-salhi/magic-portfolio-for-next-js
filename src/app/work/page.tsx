import type { Metadata } from "next";
import { projects, workHref } from "@/content/projects";
import { SiteHeader } from "@/ui/SiteHeader";

export const metadata: Metadata = {
  title: "Projects",
  description: "Security projects by Fares Salhi, with code, measured results and known limits.",
  alternates: { canonical: "/work" },
};

export default function Work() {
  return (
    <>
      <SiteHeader />
      <main className="paper">
        <h1>Projects</h1>
        <p className="lead">Security projects with code, measured results and known limits.</p>
        <ul className="rows index">
          {projects.map((p) => (
            <li key={p.slug}>
              <h2>
                <a href={workHref(p.slug)}>{p.title}</a>
              </h2>
              <span>{p.summary}</span>
              <span className="meta">{p.role}</span>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}

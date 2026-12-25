import { projects } from "@/content/projects";
import { Motif } from "./Motif";
import { ProjectLink } from "./ProjectLink";

/** What the monitor shows: continues pipeline/graphics/out/screen-monitor.png once it docks. */
export function Desktop() {
  return (
    <div className="screen monitor" data-screen="monitor">
      <div className="screenIn">
        <p className="menubar">
          <span>Projects</span>
          <span>{projects.length} items</span>
        </p>
        <ul className="tiles">
          {projects.map((p) => (
            <li key={p.slug} className={p.tier === "flagship" ? "major" : undefined}>
              <ProjectLink slug={p.slug}>
                <span className="icon">
                  <Motif slug={p.slug} />
                </span>
                <span className="name">{p.short}</span>
                {p.line && <span className="line">{p.line}</span>}
              </ProjectLink>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

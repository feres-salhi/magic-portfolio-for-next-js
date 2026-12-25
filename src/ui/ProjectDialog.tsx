"use client";

import { useEffect, useRef } from "react";
import { diagrams } from "@/content/diagrams";
import { CV } from "@/content/profile";
import { bySlug, type Project } from "@/content/projects";
import { getState, useWorkspace } from "@/state/store";
import { Diagram } from "./Diagram";
import { closeProject, dialogOrigin, reducedMotion, refocus, syncProject } from "./nav";

/** The keyframe that puts the window over the rectangle it grew out of. */
function collapsed(d: HTMLElement, from: DOMRect | null): Keyframe {
  if (!from || reducedMotion()) return { opacity: 0 };
  const to = d.getBoundingClientRect();
  return {
    opacity: 0.2,
    transformOrigin: "0 0",
    transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`,
  };
}
const open = { opacity: 1, transformOrigin: "0 0", transform: "none" };

export function ProjectDialog() {
  const slug = useWorkspace((s) => s.openProject);
  const ref = useRef<HTMLDialogElement>(null);
  // the last project stays rendered while the window shrinks away
  const last = useRef<Project | undefined>(undefined);
  if (slug) last.current = bySlug(slug);
  const project = last.current;

  useEffect(() => {
    syncProject();
    addEventListener("popstate", syncProject);
    return () => removeEventListener("popstate", syncProject);
  }, []);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const timing = { duration: reducedMotion() ? 120 : 320, easing: "cubic-bezier(.2,.7,.2,1)" };
    if (slug) {
      for (const a of d.getAnimations()) a.cancel();
      if (d.open) return;
      d.showModal();
      d.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
      d.scrollTop = 0;
      d.animate([collapsed(d, dialogOrigin()), open], timing);
      return;
    }
    if (!d.open) return;
    const a = d.animate([open, collapsed(d, dialogOrigin())], { ...timing, fill: "forwards" });
    a.onfinish = () => {
      d.close();
      a.cancel();
      refocus();
    };
  }, [slug]);

  return (
    <dialog
      ref={ref}
      className="window"
      aria-labelledby="window-title"
      onCancel={(e) => {
        e.preventDefault();
        closeProject();
      }}
      // the browser can still close it on its own, for example on a second Escape
      onClose={() => getState().openProject && closeProject()}
      onClick={(e) => e.target === ref.current && closeProject()}
    >
      {project && (
        <div className="windowBody" key={project.slug}>
          <div className="windowBar">
            <a href={CV} download>
              Download CV
            </a>
            <button type="button" onClick={closeProject}>
              Close
            </button>
          </div>
          <h2 id="window-title" tabIndex={-1}>
            {project.title}
          </h2>
          <p className="lead">{project.summary}</p>
          <p className="actions">
            <a className="primary" href={`/work/${project.slug}`}>
              Read the case study
            </a>
            <a href={project.repo}>Code on GitHub</a>
          </p>
          <div className="windowCols">
            <div>
              <h3>Evidence</h3>
              <ul>
                {project.evidence.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
              <h3>Limits</h3>
              <p>{project.limits}</p>
              <h3>My role</h3>
              <p>{project.role}</p>
              <h3>Used here</h3>
              <p>{project.skills.join(", ")}</p>
            </div>
            <Diagram diagram={diagrams[project.slug]} label={`How ${project.short} works`} />
          </div>
        </div>
      )}
    </dialog>
  );
}

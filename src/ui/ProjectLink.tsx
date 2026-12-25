"use client";

import { setState } from "@/state/store";
import { isModified, openProject } from "./nav";

/** A real link to the long read; a plain click opens the project window instead. */
export function ProjectLink({ slug, className, children }: { slug: string; className?: string; children: React.ReactNode }) {
  const hover = (on: boolean) => () => setState({ hovered: on ? `book_${slug}` : null });
  return (
    <a
      className={className}
      href={`/work/${slug}`}
      onClick={(e) => {
        if (isModified(e)) return;
        e.preventDefault();
        openProject(slug, e.currentTarget);
      }}
      onPointerEnter={hover(true)}
      onPointerLeave={hover(false)}
      onFocus={hover(true)}
      onBlur={hover(false)}
    >
      {children}
    </a>
  );
}

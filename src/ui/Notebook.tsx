"use client";

import { useState } from "react";
import { person, profileText } from "@/content/profile";
import { Education, Experience } from "./blocks";

/** The orange notebook: one paper page at a time on the desk; the text view shows the parts it has nowhere else. */
export function Notebook() {
  const pages: [string, React.ReactNode][] = [
    ["About me", profileText.map((p) => <p key={p}>{p}</p>)],
    ["Work", <Experience key="work" level="h4" />],
    ["Education", <Education key="education" />],
    [
      "Languages",
      <div key="languages">
        <p>{person.languages.join(", ")}.</p>
        <p>
          I also explain AI security from the basics as <a href={person.instagram}>@faresaisec</a> on Instagram.
        </p>
      </div>,
    ],
  ];
  const [page, setPage] = useState(0);
  const turn = (by: number) => setPage((p) => Math.max(0, Math.min(pages.length - 1, p + by)));

  return (
    <div
      className="screen notebook"
      data-screen="notebook"
      role="group"
      aria-label="About me notebook"
      onKeyDown={(e) => {
        const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!by) return;
        e.preventDefault();
        e.stopPropagation(); // the arrows turn pages here, not the camera
        turn(by);
      }}
    >
      <div className="screenIn">
        <div className="pages">
          {pages.map(([title, body], i) => (
            <section key={title} className="page" data-current={i === page || undefined} aria-label={title}>
              <h3>{title}</h3>
              {body}
            </section>
          ))}
        </div>
        <div className="turn">
          <button type="button" onClick={() => turn(-1)} aria-disabled={page === 0}>
            Previous
          </button>
          <p aria-live="polite">
            {pages[page][0]}, page {page + 1} of {pages.length}
          </p>
          <button type="button" onClick={() => turn(1)} aria-disabled={page === pages.length - 1}>
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

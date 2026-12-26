"use client";

import { useEffect, useRef, useState } from "react";
import { person, profileText } from "@/content/profile";
import { Education, Experience } from "./blocks";
import { reducedMotion } from "./nav";
import "../app/notebook.css";

const NAMES = ["Portrait", "About me", "Work", "Education", "Languages", "@faresaisec"];
const LAST = NAMES.length - 1;
/** px of paper that two readable pages need, side by side; upright screens and phones on their side show one */
const TWO = [760, 420];
const TURN = 700;

const PAGES: React.ReactNode[] = [
  <>
    <img className="photo" src="/images/avatar.jpg" width={480} height={600} loading="lazy" alt="Portrait of Fares Salhi" />
    <p className="big">{person.name}</p>
    <p>
      {person.role}, {person.employer}
    </p>
    <p className="meta">{person.city}</p>
  </>,
  <>
    <h3>About me</h3>
    {profileText.map((p) => (
      <p key={p}>{p}</p>
    ))}
  </>,
  <>
    <h3>Work</h3>
    <Experience level="h4" />
  </>,
  <>
    <h3>Education</h3>
    <Education />
  </>,
  <>
    <h3>Languages</h3>
    <ul className="tongues">
      {person.languages.map((l) => (
        <li key={l}>{l}</li>
      ))}
    </ul>
  </>,
  <>
    <h3>@faresaisec</h3>
    <p>
      I also explain AI security from the basics as <a href={person.instagram}>@faresaisec</a> on Instagram.
    </p>
    <ul className="onward">
      <li>
        <a href="/about">Full profile on one page</a>
      </li>
      <li>
        <a href="/work">All projects</a>
      </li>
    </ul>
  </>,
];

/** The orange notebook on the desk: an open book, or one page at a time where there is no room for two. 3D view only. */
export function Notebook() {
  const root = useRef<HTMLDivElement>(null);
  const [two, setTwo] = useState(true);
  const [page, setPage] = useState(0);
  /** the page we come from, while the paper moves */
  const [from, setFrom] = useState<number | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const watch = new ResizeObserver(([e]) => {
      if (!e.contentRect.width) return;
      const { width, height } = e.contentRect;
      setTwo(width >= Math.max(TWO[0], height) && height >= TWO[1]);
      setFrom(null);
    });
    watch.observe(root.current!);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (from === null) return;
    const done = setTimeout(() => setFrom(null), TURN);
    return () => clearTimeout(done);
  }, [from, page]);

  /** the first page of the sheet that shows page `i` */
  const start = (i: number) => (two ? i - (i % 2) : i);
  const open = start(page);
  const end = open + (two ? 1 : 0);
  const turn = (by: 1 | -1) => {
    const next = by > 0 ? end + 1 : start(open - 1);
    if (next < 0 || next > LAST) return;
    setFrom(reducedMotion() ? null : open);
    setPage(next);
  };

  /** What page `i` does right now: lies there, or is the front or the back of the sheet that turns. */
  const role = (i: number) => {
    const now = start(i) === open;
    const before = from !== null && start(i) === start(from);
    if (!now && !before) return undefined;
    if (from === null) return "still";
    const on = open > from;
    if (!two) return on ? (before ? "off" : "still") : now ? "back" : "still";
    // forward, the old right page turns and the new left page is its back; backward the other way round
    const moves = (i % 2 === 1) === (before ? on : !on);
    return moves ? (before ? "lift" : "land") : "still";
  };

  return (
    <div
      ref={root}
      className="screen notebook"
      data-screen="notebook"
      data-pages={two ? 2 : 1}
      role="group"
      aria-label="About me notebook"
      onKeyDown={(e) => {
        const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!by) return;
        e.preventDefault();
        e.stopPropagation(); // the arrows turn pages here, not the camera
        turn(by);
      }}
      onPointerDown={(e) => {
        touch.current = e.isPrimary && e.pointerType !== "mouse" ? { x: e.clientX, y: e.clientY } : null;
      }}
      onPointerUp={(e) => {
        const at = touch.current;
        touch.current = null;
        if (!at || !e.isPrimary) return;
        const dx = e.clientX - at.x;
        if (Math.abs(dx) > 45 && Math.abs(dx) > 1.5 * Math.abs(e.clientY - at.y)) turn(dx < 0 ? 1 : -1);
      }}
    >
      <div className="screenIn">
        <div className="book">
          {PAGES.map((body, i) => (
            <div key={NAMES[i]} className="page" data-page={i} data-side={i % 2 ? "right" : "left"} data-role={role(i)} data-current={start(i) === open || undefined}>
              <div className="ink">{body}</div>
              <p className="folio" aria-hidden="true">
                {i + 1}
              </p>
            </div>
          ))}
          {/* the same as Previous and Next, for the mouse */}
          {open > 0 && <button type="button" className="edge" data-side="left" tabIndex={-1} aria-hidden="true" onClick={() => turn(-1)} />}
          {end < LAST && <button type="button" className="edge" data-side="right" tabIndex={-1} aria-hidden="true" onClick={() => turn(1)} />}
        </div>
        <div className="turn">
          <button type="button" onClick={() => turn(-1)} aria-disabled={open === 0}>
            Previous
          </button>
          <p aria-live="polite">{two ? `${NAMES[open]} and ${NAMES[end]}, pages ${open + 1} and ${end + 1} of ${LAST + 1}` : `${NAMES[open]}, page ${open + 1} of ${LAST + 1}`}</p>
          <button type="button" onClick={() => turn(1)} aria-disabled={end === LAST}>
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { CV, person } from "@/content/profile";
import { useWorkspace } from "@/state/store";
import { enter, exitFocus, isModified, setView } from "./nav";

const LINKS = [
  ["holo-folivora", "Work"],
  ["projects", "Projects"],
  ["skills", "Skills"],
  ["hardware", "Hardware"],
  ["library", "Library"],
  ["achievements", "Achievements"],
  ["news", "News"],
  ["contact", "Contact"],
  ["about", "About"],
] as const;

const closeMenu = () => document.getElementById("tour")?.hidePopover?.();

/** In the room a header link flies there; in the text view the browser scrolls to the section. */
const follow = (id: string | null) => (e: React.MouseEvent) => {
  closeMenu();
  if (isModified(e)) return;
  e.preventDefault();
  if (id) enter(id);
  else {
    exitFocus();
    if (document.documentElement.dataset.view !== "3d") scrollTo({ top: 0 });
  }
};

export function Header() {
  const focus = useWorkspace((s) => s.focus);
  const here = focus?.startsWith("book-") ? "library" : focus?.startsWith("award-") ? "achievements" : focus;
  // the field stays on narrow screens; "Working Student" is hidden by layout only
  const [role, ...rest] = person.role.split(", ");
  return (
    <>
      <a
        className="skip toTextSkip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          setView("text");
          setTimeout(() => document.getElementById("main")?.focus(), 50);
        }}
      >
        Skip to the text view
      </a>
      <a className="skip toContent" href="#main">
        Skip to content
      </a>
      <header className="bar">
        <a className="brand" href="/" onClick={follow(null)}>
          <span>{person.name}</span>
          <small>
            <span className="more">{role}, </span>
            {rest.join(", ")}
          </small>
        </a>
        <button type="button" className="menu" popoverTarget="tour">
          Menu
        </button>
        <nav id="tour" popover="auto" aria-label="Sections">
          <ul>
            {LINKS.map(([id, name]) => (
              <li key={id}>
                <a href={`#${id}`} onClick={follow(id)} aria-current={here === id ? "true" : undefined}>
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <button type="button" className="view toText" onClick={() => setView("text")}>
          Text view
        </button>
        <button type="button" className="view to3d" onClick={() => setView("3d")}>
          3D view
        </button>
        <a className="cv" href={CV} download>
          Download CV
        </a>
      </header>
    </>
  );
}

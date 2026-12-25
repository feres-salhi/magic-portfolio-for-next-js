"use client";

import { CV, person } from "@/content/profile";
import { SCENES, type SceneId, useWorkspace } from "@/state/store";
import { Marker } from "./Marker";
import { go, isModified, setView } from "./nav";

export const SCENE_LABEL: Record<SceneId, string> = {
  arrival: "Start",
  intro: "Intro",
  projects: "Projects",
  skills: "Skills",
  hardware: "Hardware",
  library: "Library",
  achievements: "Achievements",
  contact: "Contact",
  about: "About",
};

const jump = (id: SceneId) => (e: React.MouseEvent) => {
  if (isModified(e)) return;
  e.preventDefault();
  document.getElementById("tour")?.hidePopover?.();
  go(id);
};

const switchTo = (view: "text" | "3d") => () => {
  document.getElementById("tour")?.hidePopover?.();
  setView(view);
};

export function Header() {
  const scene = useWorkspace((s) => s.scene);
  return (
    <header className="bar">
      <a className="brand" href="#arrival" onClick={jump("arrival")}>
        {person.name}
      </a>
      <button type="button" className="menu" popoverTarget="tour">
        Tour
      </button>
      <nav id="tour" popover="auto" aria-label="Tour">
        <ol>
          {SCENES.map((id, i) => (
            <li key={id}>
              <a href={`#${id}`} onClick={jump(id)} aria-current={scene === id ? "true" : undefined}>
                <Marker n={i >= 2 ? i - 1 : undefined} />
                {SCENE_LABEL[id]}
              </a>
            </li>
          ))}
        </ol>
        <div className="tourView">
          <button type="button" className="view toText" onClick={switchTo("text")}>
            Text view
          </button>
          <button type="button" className="view to3d" onClick={switchTo("3d")}>
            3D view
          </button>
        </div>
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
  );
}

"use client";

/* The words beside a hologram. They read the same clock as the scene (state/holo.ts), so both change in the same frame. */
import { useEffect, useRef } from "react";
import type { Story } from "@/content/holograms";
import { workHref } from "@/content/projects";
import { onTick, progress, seek, skipStep, togglePlay } from "@/state/holo";
import { getState, setState, useWorkspace } from "@/state/store";
import { reducedMotion } from "./nav";

const ICON = { prev: "M18 5v14L8 12zM6 5v14", pause: "M8 5v14M16 5v14", play: "M8 5l11 7-11 7z", next: "M6 5v14l10-7zM18 5v14" };
const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d={d} />
  </svg>
);

export function HoloPanel({ story }: { story: Story }) {
  const index = useWorkspace((s) => s.holoStep);
  const playing = useWorkspace((s) => s.holoPlaying);
  const level = useWorkspace((s) => s.holoLevel);
  const camera = useWorkspace((s) => s.camera);
  const dots = useRef<HTMLOListElement>(null);
  const main = useRef<HTMLButtonElement>(null);
  const still = reducedMotion();
  const step = story.steps[Math.min(index, story.steps.length - 1)];

  useEffect(() => {
    const show = () => dots.current?.style.setProperty("--p", progress().toFixed(3));
    show();
    return onTick(show);
  }, []);

  useEffect(() => {
    if (camera === "focused") main.current?.focus({ preventScroll: true });
  }, [camera, story]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || getState().openProject || document.querySelector("dialog[open], :popover-open")) return;
      const on = e.target instanceof Element ? e.target : null;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") skipStep(e.key === "ArrowRight" ? 1 : -1);
      // a focused button or link answers to Space itself
      else if (e.key === " " && !still && !on?.closest("button, a, input, textarea, select")) togglePlay();
      else return;
      e.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [still]);

  return (
    <section className="holo" aria-label={`Hologram: ${story.bait}`} data-step={step.id} data-level={level}>
      {/* read aloud only when the visitor sets the pace */}
      <div className="say" aria-live={playing ? "off" : "polite"}>
        <h2>{step.title}</h2>
        <p>{step[level]}</p>
      </div>
      <ol ref={dots} className="dots" aria-label="Steps">
        {story.steps.map((s, i) => (
          <li key={s.id}>
            <button
              type="button"
              aria-label={`Step ${i + 1} of ${story.steps.length}: ${s.title}`}
              title={s.title}
              aria-current={i === index ? "step" : undefined}
              data-done={i < index || undefined}
              onClick={() => seek(i)}
            />
          </li>
        ))}
      </ol>
      <div className="keys">
        <button type="button" aria-label="Previous step" title="Previous step" onClick={() => skipStep(-1)}>
          <Icon d={ICON.prev} />
        </button>
        {!still && (
          <button ref={main} type="button" aria-label={playing ? "Pause" : "Play"} title={playing ? "Pause" : "Play"} onClick={togglePlay}>
            <Icon d={playing ? ICON.pause : ICON.play} />
          </button>
        )}
        <button ref={still ? main : undefined} type="button" aria-label="Next step" title="Next step" onClick={() => skipStep(1)}>
          <Icon d={ICON.next} />
        </button>
        <div className="level" role="group" aria-label="Explanation">
          {(["simple", "technical"] as const).map((l) => (
            <button key={l} type="button" aria-pressed={level === l} onClick={() => setState({ holoLevel: l })}>
              {l === "simple" ? "Simple" : "Technical"}
            </button>
          ))}
        </div>
      </div>
      <a href={workHref(story.slug)}>Read the full project</a>
    </section>
  );
}


"use client";

/* The first-visit hint, the flag counter with its notice, and the sound switch. */
import { useEffect, useState } from "react";
import { ALL_FOUND, FLAGS, flagById } from "@/state/flags";
import { getState, useWorkspace } from "@/state/store";
import { FLAG_EVENT } from "./game";

/** Shown on the first visit until the first input. The status box is there from the start, so it is announced. */
export function Hint() {
  const focus = useWorkspace((s) => s.focus);
  const settled = useWorkspace((s) => s.ready && s.camera !== "intro");
  // "never": dismissed before it was shown, so nothing is put on screen or announced
  const [state, setState] = useState<"waiting" | "shown" | "gone" | "never">("waiting");

  useEffect(() => {
    if (state === "gone" || state === "never") return;
    if (focus) return setState(state === "shown" ? "gone" : "never"); // also a direct item link
    if (state === "waiting") {
      if (!settled) return;
      try {
        if (localStorage.getItem("hint")) return setState("never");
        localStorage.setItem("hint", "1");
      } catch {
        // storage blocked: the hint comes back next time
      }
      setState("shown");
    }
  }, [focus, settled, state]);

  // any input counts, also one made during the opening shot
  useEffect(() => {
    const gone = () => setState((s) => (s === "waiting" || s === "never" ? "never" : "gone"));
    const types = ["pointerdown", "keydown", "wheel"] as const;
    for (const t of types) addEventListener(t, gone, { capture: true, once: true, passive: true });
    return () => types.forEach((t) => removeEventListener(t, gone, { capture: true }));
  }, []);

  return (
    <div className="hint" role="status" data-gone={state === "gone" || state === "never" || undefined}>
      {(state === "shown" || state === "gone") && <p>Drag to look around. Click anything.</p>}
    </div>
  );
}

export function Flags() {
  const found = useWorkspace((s) => s.flags.length);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let timer = 0;
    const show = (e: Event) => {
      const { id, fresh } = (e as CustomEvent<{ id: string; fresh: boolean }>).detail;
      const { length } = getState().flags;
      const done = fresh && length === FLAGS.length;
      setNotice(`${fresh ? "Captured" : "Already captured"} ${flagById(id)!.text}${done ? `. ${ALL_FOUND}` : ""}`);
      clearTimeout(timer);
      timer = window.setTimeout(() => setNotice(""), done ? 9000 : 5000);
    };
    addEventListener(FLAG_EVENT, show);
    return () => {
      clearTimeout(timer);
      removeEventListener(FLAG_EVENT, show);
    };
  }, []);

  return (
    <div className="flags">
      {found > 0 && (
        <p className="count">
          Flags {found} of {FLAGS.length}
        </p>
      )}
      <div role="status">{notice && <p>{notice}</p>}</div>
    </div>
  );
}

// remembered while the page lives, never stored
let wanted = false;

/** The audio context exists only after a click on the switch, and is closed with the room. */
export function useSound() {
  const [on, setOn] = useState(wanted);
  useEffect(() => {
    if (!on) return;
    const ctx = new AudioContext();
    let stop: (() => void) | undefined;
    let dead = false;
    void import("./sound").then((m) => {
      if (!dead) stop = m.startSound(ctx);
    });
    return () => {
      dead = true;
      if (stop) stop();
      else void ctx.close();
    };
  }, [on]);
  return [on, () => setOn((wanted = !on))] as const;
}

export function SoundButton({ on, onClick }: { on: boolean; onClick(): void }) {
  return (
    <button type="button" aria-label="Sound" aria-pressed={on} title={on ? "Sound on" : "Sound off"} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d={on ? "M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12" : "M4 9h4l5-4v14l-5-4H4zM16 9l5 6M21 9l-5 6"} />
      </svg>
      <span className="word">Sound {on ? "on" : "off"}</span>
    </button>
  );
}

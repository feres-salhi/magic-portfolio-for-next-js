"use client";

import { useEffect, useRef } from "react";
import { getState, SCENES, type SceneId, setState, subscribe, useWorkspace } from "@/state/store";
import { go, three, type ThreeModule } from "./nav";
import { ProjectDialog } from "./ProjectDialog";

/** What a click on something in the room does. */
function activate(name: string) {
  const [kind, ...rest] = name.split("_");
  const id = rest.join("_");
  if (kind === "book") location.assign(`/work/${id}`);
  else if (kind === "marker") go(id as SceneId);
  else if (kind === "award") {
    const row = document.getElementById(`award-${id}`);
    document.getElementById("achievements")?.scrollIntoView({ behavior: "instant" });
    row?.scrollIntoView({ behavior: "instant", block: "nearest" });
    row?.focus({ preventScroll: true });
  } else if (name === "screen_monitor") go("projects");
  else if (name === "screen_laptop") {
    go("skills");
    document.getElementById("terminal-input")?.focus({ preventScroll: true });
  } else if (name === "screen_phone") go("contact");
  else if (name === "lamp") setState({ lampOn: !getState().lampOn });
}

export function Stage() {
  const mode = useWorkspace((s) => s.mode);
  const ready = useWorkspace((s) => s.ready);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setState({ mode: document.documentElement.dataset.view === "3d" ? "3d" : "text" });
    let lit = false;
    const lamp = () => {
      if (!lit && getState().scene === "hardware") {
        lit = true;
        setState({ lampOn: true });
      }
    };
    return subscribe(lamp);
  }, []);

  // The 3D code reports the current stop once it runs; until then, and in text mode, the DOM does.
  useEffect(() => {
    if (ready) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setState({ scene: e.target.id as SceneId });
      },
      { rootMargin: "-45% 0px -54% 0px" },
    );
    for (const id of SCENES) {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, [ready]);

  useEffect(() => {
    if (mode === "pending") return;
    const root = document.documentElement;
    if (root.dataset.view !== mode) {
      // the two views have different section heights: stay at the section, not at the pixel
      const here = [...document.querySelectorAll("[data-scene]")].find((s) => s.getBoundingClientRect().bottom > innerHeight / 2);
      root.dataset.view = mode;
      here?.scrollIntoView({ behavior: "instant" });
    }
    if (mode !== "3d" || !canvas.current) return;
    const el = canvas.current;
    let dispose: (() => void) | undefined;
    let cancelled = false;
    const fail = (reason: unknown) => {
      console.warn("3D view unavailable:", reason);
      document.documentElement.dataset.nogl = ""; // hides the 3D button until reload
      setState({ mode: "text", ready: false });
    };
    // Let the text paint and settle before asking for the 3D code.
    const start = () =>
      import("@/three")
        .then((m) => {
          if (cancelled) return;
          const t = m as unknown as ThreeModule;
          if (t.canRun3D?.() === false) return fail("not supported here");
          three.current = t;
          // after the tap's emulated mouse events, which would otherwise take the focus away
          const onActivate = (name: string) => void setTimeout(activate, 50, name);
          dispose = t.mount(el, { onReady: () => setState({ ready: true }), onFail: fail, onActivate });
        })
        .catch(fail);
    const idle = "requestIdleCallback" in window;
    const handle = idle ? requestIdleCallback(start, { timeout: 1500 }) : window.setTimeout(start, 200);
    return () => {
      cancelled = true;
      if (idle) cancelIdleCallback(handle);
      else clearTimeout(handle);
      dispose?.();
      three.current = null;
      for (const s of document.querySelectorAll("[data-docked]")) s.removeAttribute("data-docked");
      setState({ ready: false });
    };
  }, [mode]);

  return (
    <>
      {mode === "3d" && <canvas ref={canvas} className="room" data-ready={ready || undefined} aria-hidden="true" />}
      <div data-stage aria-hidden="true" />
      <ProjectDialog />
    </>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { getState, setState, useWorkspace } from "@/state/store";
import { Hud } from "./Hud";
import { enter, exitFocus, sync, three, type ThreeModule, unfold } from "./nav";
import { ProjectDialog } from "./ProjectDialog";
import { watchDocking } from "./dock";
import { flagById } from "@/state/flags";
import { capture, loadFlags } from "./game";

/** What a click on something in the room does. */
function activate(id: string) {
  if (id === "lamp") setState({ lampOn: !getState().lampOn });
  else if (flagById(id)) capture(id);
  else enter(id);
}

export function Stage() {
  const mode = useWorkspace((s) => s.mode);
  const ready = useWorkspace((s) => s.ready);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setState({ mode: document.documentElement.dataset.view === "3d" ? "3d" : "text" });
    sync();
    loadFlags();
    const onKey = (e: KeyboardEvent) => {
      // the project window and the header menu close themselves first
      if (e.key !== "Escape" || document.querySelector("dialog[open], :popover-open")) return;
      if (getState().mode === "3d") exitFocus();
    };
    addEventListener("popstate", sync);
    addEventListener("keydown", onKey);
    const undock = watchDocking(document.getElementById("main")!);
    return () => {
      removeEventListener("popstate", sync);
      removeEventListener("keydown", onKey);
      undock();
    };
  }, []);

  useEffect(() => {
    if (mode === "pending") return;
    const root = document.documentElement;
    const switched = root.dataset.view !== mode;
    root.dataset.view = mode;
    // back from the text view the camera starts at home, so the picture must too
    if (switched && mode === "3d") root.dataset.poster = "home";
    const focus = getState().focus;
    history.scrollRestoration = mode === "3d" ? "manual" : "auto";
    // the two views share the address: keep the place, not the pixel
    if (mode === "3d") scrollTo({ top: 0, behavior: "instant" });
    else if (focus) {
      const el = unfold(focus);
      if (switched) el?.scrollIntoView({ behavior: "instant" });
    }
    if (mode !== "3d" || !canvas.current) return;
    const el = canvas.current;
    let dispose: (() => void) | undefined;
    let cancelled = false;
    const fail = (reason: unknown) => {
      console.warn("3D view unavailable:", reason);
      root.dataset.nogl = ""; // hides the 3D button until reload, and puts the picture above the text
      setState({ mode: "text", ready: false });
    };
    // Let the picture paint before asking for the 3D code.
    const start = () =>
      import("@/three")
        .then((m) => {
          if (cancelled) return;
          const t = m as unknown as ThreeModule;
          if (t.canRun3D?.() === false) return fail("not supported here");
          three.current = t;
          dispose = t.mount(el, {
            onReady: () => setState({ ready: true }),
            onFail: fail,
            // after the tap's emulated mouse events, which would otherwise take the focus away
            onActivate: (id) => void setTimeout(activate, 50, id),
            onExit: exitFocus,
          });
        })
        .catch(fail);
    const idle = "requestIdleCallback" in window;
    const handle = idle ? requestIdleCallback(start, { timeout: 500 }) : window.setTimeout(start, 100);
    return () => {
      cancelled = true;
      if (idle) cancelIdleCallback(handle);
      else clearTimeout(handle);
      dispose?.();
      three.current = null;
      for (const s of document.querySelectorAll("[data-docked]")) s.removeAttribute("data-docked");
      setState({ ready: false, hovered: null });
    };
  }, [mode]);

  // the poster leaves once the canvas has faded in over it
  useEffect(() => {
    document.documentElement.toggleAttribute("data-ready", ready);
  }, [ready]);

  return (
    <>
      {mode === "3d" && <canvas ref={canvas} className="room" data-ready={ready || undefined} aria-hidden="true" />}
      {mode === "3d" && <Hud />}
      <ProjectDialog />
    </>
  );
}

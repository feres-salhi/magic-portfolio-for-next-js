// Docked screens: keyboard focus when the camera has arrived, and the grow and shrink of the full view.
import { getState } from "@/state/store";
import { reducedMotion } from "./nav";

const timing = () => ({ duration: reducedMotion() ? 120 : 380, easing: "cubic-bezier(.2,.7,.2,1)" });

/** The keyframe that lays `el` over the rectangle of the object it belongs to. */
function collapsed(el: HTMLElement, from: DOMRect): Keyframe {
  if (reducedMotion()) return { opacity: 0 };
  const to = el.getBoundingClientRect();
  return {
    opacity: 0.2,
    transformOrigin: "0 0",
    transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`,
  };
}
const full: Keyframe = { opacity: 1, transformOrigin: "0 0", transform: "none" };

function arrive(el: HTMLElement) {
  if (el.contains(document.activeElement) || document.querySelector("dialog[open]")) return;
  // on touch a focused input would pop up the on-screen keyboard
  const input = matchMedia("(pointer: fine)").matches ? el.querySelector<HTMLElement>("#terminal-input") : null;
  if (!input) el.tabIndex = -1;
  (input ?? el).focus({ preventScroll: true });
}

export function watchDocking(root: HTMLElement): () => void {
  const from = new WeakMap<HTMLElement, DOMRect>();
  const observer = new MutationObserver((records) => {
    for (const { target, oldValue } of records) {
      const el = target as HTMLElement;
      const value = el.getAttribute("data-docked");
      if (value !== null && oldValue === null) {
        el.removeAttribute("data-leaving");
        for (const a of el.getAnimations()) a.cancel();
        if (value === "full") {
          const px = (name: string) => parseFloat(el.style.getPropertyValue(`--screen-${name}`)) || 0;
          const rect = new DOMRect(px("x"), px("y"), px("w"), px("h"));
          from.set(el, rect);
          if (rect.width && rect.height) el.animate([collapsed(el, rect), full], timing());
        }
        arrive(el);
      } else if (value === null && oldValue === "full" && getState().mode === "3d") {
        const rect = from.get(el);
        if (!rect?.width) continue;
        el.setAttribute("data-leaving", "");
        const a = el.animate([full, collapsed(el, rect)], timing());
        a.onfinish = a.oncancel = () => el.removeAttribute("data-leaving");
      }
    }
  });
  observer.observe(root, { subtree: true, attributes: true, attributeFilter: ["data-docked"], attributeOldValue: true });
  return () => observer.disconnect();
}

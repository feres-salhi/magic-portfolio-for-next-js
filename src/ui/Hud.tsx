"use client";

/* Everything drawn over the room: Back, the caption, the small controls, the label over an item, and the
   list of room items for keyboard and screen reader users. */
import { useEffect, useRef, useState } from "react";
import { storyOf } from "@/content/holograms";
import { achievements } from "@/content/profile";
import { bySlug, workHref } from "@/content/projects";
import { flagById, FLAGS } from "@/state/flags";
import { itemById, ITEMS, LAMP } from "@/state/items";
import { getState, setState, subscribe, useWorkspace } from "@/state/store";
import { Flags, Hint, SoundButton, useSound } from "./Extras";
import { capture } from "./game";
import { HoloPanel } from "./HoloPanel";
import { enter, exitFocus, openProject, restoring, returnFocus, three } from "./nav";
import { NewsPause } from "./News";

const label = (id: string) => (id === LAMP.id ? LAMP.label : (itemById(id) ?? flagById(id))?.label);

function Caption({ id }: { id: string }) {
  if (id === "library") return <p>One book per project. Choose a book to read its write-up.</p>;
  if (id === "achievements") return <p>Certificates and competitions. Choose one to read it.</p>;
  if (id.startsWith("book-")) {
    const p = bySlug(id.slice(5))!;
    return (
      <p>
        <strong>{p.title}</strong> <span>{p.line ?? p.role}.</span> <a href={workHref(p.slug)}>Read the write-up</a>
      </p>
    );
  }
  if (id.startsWith("award-")) {
    const a = achievements.find((x) => `award-${x.id}` === id)!;
    return (
      <p>
        <strong>{a.title}</strong>{" "}
        <span>
          {a.by}. {a.when}.
        </span>{" "}
        {a.link && <a href={a.link.href}>{a.link.label}</a>}
      </p>
    );
  }
  if (id === "hardware") {
    const p = bySlug("adsb-spoofing-detector")!;
    return (
      <p>
        <a href={workHref(p.slug)}>{p.title}</a>. <span>Hardware projects are still underway.</span>
      </p>
    );
  }
  if (id === "board") {
    return (
      <p>
        <a href={workHref("agentwarden")}>Read the write-up</a>{" "}
        <button type="button" onClick={(e) => openProject("agentwarden", e.currentTarget)}>
          Open project
        </button>
      </p>
    );
  }
  return null;
}
const CAPTIONED = /^(library|achievements|hardware|board|book-|award-)/;

const ICON = {
  left: "M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 10",
  right: "M15 7l5 5-5 5M20 12H9a5 5 0 0 0 0 10",
  reset: "M4 11l8-7 8 7M6 10v10h12V10",
};
function Control({ name, icon, onClick }: { name: string; icon: keyof typeof ICON; onClick(): void }) {
  return (
    <button type="button" aria-label={name} title={name} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d={ICON[icon]} />
      </svg>
    </button>
  );
}

/** The label (and for the keyboard, the ring) over an item. Placed without React state: it follows the camera. */
function Tag({ keyboard }: { keyboard: React.RefObject<string | null> }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const place = () => {
      const el = ref.current!;
      const { hovered, focus } = getState();
      const rect = hovered && hovered !== focus ? three.current?.rectOfItem(hovered) : null;
      el.hidden = !rect;
      if (!rect) return;
      const w = Math.max(44, rect.width);
      const h = Math.max(44, rect.height);
      el.style.transform = `translate(${rect.x - (w - rect.width) / 2}px, ${rect.y - (h - rect.height) / 2}px)`;
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      el.toggleAttribute("data-ring", keyboard.current === hovered);
      el.toggleAttribute("data-low", rect.y < 110);
      el.firstElementChild!.textContent = itemById(hovered)?.tag ?? label(hovered!) ?? "";
      el.toggleAttribute("data-under", !!storyOf(hovered));
    };
    const off = subscribe(place);
    const frames = three.current?.onFrame(place);
    return () => {
      off();
      frames?.();
    };
  }, [keyboard]);
  return (
    <div ref={ref} className="tag" aria-hidden="true" hidden>
      <span />
    </div>
  );
}

function RoomItems({ keyboard }: { keyboard: React.RefObject<string | null> }) {
  const focus = useWorkspace((s) => s.focus);
  const lampOn = useWorkspace((s) => s.lampOn);
  const found = useWorkspace((s) => s.flags);
  const button = (id: string, text: string, press = () => enter(id)) => (
    <li key={id}>
      <button
        type="button"
        aria-current={focus === id ? "true" : undefined}
        aria-pressed={id === LAMP.id ? lampOn : undefined}
        data-flag={flagById(id) ? "" : undefined}
        onClick={press}
        onFocus={(e) => {
          if (!e.currentTarget.matches(":focus-visible")) return;
          keyboard.current = id;
          setState({ hovered: id });
          if (!restoring) three.current?.faceItem(id);
        }}
        onBlur={() => {
          keyboard.current = null;
          setState({ hovered: null });
        }}
      >
        {text}
      </button>
    </li>
  );
  return (
    <nav className="things" aria-label="Things in the room">
      <ul>
        {ITEMS.map((i) => button(i.id, i.label))}
        {button(LAMP.id, LAMP.label, () => setState({ lampOn: !lampOn }))}
        {FLAGS.map((f) => button(f.id, found.includes(f.id) ? `${f.label}, captured` : f.label, () => capture(f.id)))}
      </ul>
    </nav>
  );
}

export function Hud() {
  const ready = useWorkspace((s) => s.ready);
  const focus = useWorkspace((s) => s.focus);
  const camera = useWorkspace((s) => s.camera);
  const keyboard = useRef<string | null>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const last = useRef<string | null>(null);
  const [lit, setLit] = useState(false);
  const [sound, toggleSound] = useSound();

  useEffect(() => {
    if (focus) last.current = focus;
    else if (last.current) {
      last.current = null;
      setTimeout(returnFocus, 50);
    }
  }, [focus]);

  // items with a screen take focus when it docks (dock.ts); the others when the camera arrives
  useEffect(() => {
    if (ready && focus && camera === "focused" && !itemById(focus)?.screen && !storyOf(focus)) backButton.current?.focus({ preventScroll: true });
    if (focus === "hardware" && !lit) {
      setLit(true);
      setState({ lampOn: true });
    }
  }, [ready, focus, camera, lit]);

  return (
    <>
      <Hint />
      {focus && (
        <button ref={backButton} type="button" className="back" onClick={exitFocus}>
          Back to room
        </button>
      )}
      {ready && (
        <>
          <RoomItems keyboard={keyboard} />
          {/* in a focused view only the switch for running sound stays */}
          {(!focus || sound) && (
            <div className="controls" role="group" aria-label={focus ? "Sound" : "Look around"}>
              {!focus && (
                <>
                  <Control name="Turn left" icon="left" onClick={() => three.current?.turn(-1)} />
                  <Control name="Reset view" icon="reset" onClick={() => three.current?.reset()} />
                  <Control name="Turn right" icon="right" onClick={() => three.current?.turn(1)} />
                  <NewsPause />
                </>
              )}
              <SoundButton on={sound} onClick={toggleSound} />
            </div>
          )}
          <Flags />
          <Tag keyboard={keyboard} />
        </>
      )}
      {ready && storyOf(focus) && <HoloPanel key={focus} story={storyOf(focus)!} />}
      {focus && CAPTIONED.test(focus) && (
        <div className="caption">
          <Caption id={focus} />
        </div>
      )}
    </>
  );
}

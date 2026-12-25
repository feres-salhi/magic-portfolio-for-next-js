"use client";

import { useEffect, useRef, useState } from "react";
import { CV } from "@/content/profile";
import { ALL_FOUND, FLAGS } from "@/state/flags";
import { getState, setState, useWorkspace } from "@/state/store";
import { enter, openProject, reducedMotion, SECTIONS, setView } from "./nav";
import { FLAG_EVENT } from "./game";
import { complete, type Line, run, type TermData } from "./shell";

const prompt = (cwd: string) => `fares@workspace:~${cwd ? `/${cwd}` : ""}$`;
/** Typed once on first arrival, the same two commands as the baked laptop screen. */
const INTRO = ["ls", "ls skills/"];

type Entry = Line & { cmd?: string };

const Prompt = ({ cwd }: { cwd: string }) => <span className="ps1">{prompt(cwd)}</span>;

export function Terminal({ data: content }: { data: Omit<TermData, "sections" | "flags"> }) {
  const found = useWorkspace((s) => s.flags);
  const flags = FLAGS.map((f) => ({ text: f.text, hint: f.hint, found: found.includes(f.id) }));
  const data: TermData = { ...content, sections: SECTIONS, flags };
  const intro = INTRO.map((cmd) => ({ cmd, out: run(cmd, "", data).lines }));
  const finished = (): Entry[] => intro.flatMap((s) => [{ text: s.cmd, cmd: "" }, ...s.out]);

  // The server renders the finished output; typing only rewinds it once script runs.
  const [log, setLog] = useState<Entry[]>(finished);
  const [typing, setTyping] = useState(false);
  const [cwd, setCwd] = useState("");
  const [value, setValue] = useState("");
  const history = useRef<string[]>([...INTRO]);
  const cursor = useRef(INTRO.length);
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const waiting = useRef(false);
  const mode = useWorkspace((s) => s.mode);

  const toEnd = () => requestAnimationFrame(() => scroller.current?.scrollTo(0, scroller.current.scrollHeight));

  // the last flag also leaves a note here
  useEffect(() => {
    const note = (e: Event) => {
      if ((e as CustomEvent<{ fresh: boolean }>).detail.fresh && getState().flags.length === FLAGS.length) {
        setLog((l) => [...l, { text: ALL_FOUND }].slice(-200));
        toEnd();
      }
    };
    addEventListener(FLAG_EVENT, note);
    return () => removeEventListener(FLAG_EVENT, note);
  }, []);

  // In the room the two commands are typed when the laptop screen docks; the text view shows the result.
  useEffect(() => {
    if (mode !== "3d" || reducedMotion()) return;
    waiting.current = true;
    setTyping(true);
    setLog([]);
    const timers: number[] = [];
    const at = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms));
    const finish = () => {
      if (!waiting.current) return;
      waiting.current = false;
      for (const t of timers) clearTimeout(t);
      setTyping(false);
      setLog(finished());
    };
    let started = false;
    const start = () => {
      if (started) return;
      started = true;
      let t = 250;
      const done: Entry[] = [];
      for (const step of intro) {
        const before = [...done];
        for (let n = 0; n <= step.cmd.length; n++) {
          at((t += 70), () => setLog([...before, { text: step.cmd.slice(0, n), cmd: "" }]));
        }
        done.push({ text: step.cmd, cmd: "" }, ...step.out);
        const after = [...done];
        at((t += 280), () => setLog(after));
        t += 250;
      }
      at(t, finish);
    };
    const el = root.current!;
    const dock = new MutationObserver(() => el.hasAttribute("data-docked") && start());
    dock.observe(el, { attributes: true, attributeFilter: ["data-docked"] });
    if (el.hasAttribute("data-docked")) start();
    // only input inside the terminal skips the typing: a drag in the room must not
    el.addEventListener("keydown", finish, true);
    el.addEventListener("pointerdown", finish, true);
    return () => {
      dock.disconnect();
      el.removeEventListener("keydown", finish, true);
      el.removeEventListener("pointerdown", finish, true);
      finish();
    };
  }, [mode]);

  const submit = (command: string) => {
    const r = run(command, cwd, data);
    if (command.trim()) history.current.push(command);
    cursor.current = history.current.length;
    setValue("");
    setCwd(r.cwd);
    setLog((l) => [...l, { text: command, cmd: cwd }, ...r.lines].slice(-200));
    toEnd();
    const e = r.effect;
    if (!e) return;
    if (e.type === "clear") setLog([]);
    else if (e.type === "open") openProject(e.slug, input.current ?? undefined);
    else if (e.type === "go") enter(e.section);
    else if (e.type === "lamp") setState({ lampOn: e.on });
    else if (e.type === "view") setView(e.view);
    else {
      const a = document.createElement("a");
      a.href = CV;
      a.download = "";
      a.click();
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Tab" && !e.shiftKey && value) {
      // Only swallow Tab when it completes something, so focus can always leave.
      const c = complete(value, cwd, data);
      if (c.value === value && !c.options.length) return;
      e.preventDefault();
      setValue(c.value);
      if (c.options.length) {
        setLog((l) => [...l, { text: c.options.join("  ") }]);
        toEnd();
      }
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      cursor.current = Math.max(0, Math.min(history.current.length, cursor.current + (e.key === "ArrowUp" ? -1 : 1)));
      setValue(history.current[cursor.current] ?? "");
    }
  };

  return (
    <div ref={root} className="screen terminal" data-screen="laptop">
      <div className="screenIn">
        <div ref={scroller} className="scroll">
          <div className="output" role="log" aria-label="Terminal output" aria-live={typing ? "off" : "polite"}>
            {log.map((l, i) => (
              <p key={i} className={l.cmd !== undefined ? "cmd" : undefined}>
                {l.cmd !== undefined && (
                  <>
                    <Prompt cwd={l.cmd} />{" "}
                  </>
                )}
                {l.href ? <a href={l.href}>{l.text}</a> : l.text}
              </p>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit(value);
            }}
          >
            <label htmlFor="terminal-input">
              <span aria-hidden="true">
                <Prompt cwd={cwd} />
              </span>
              <span className="sr">Terminal command</span>
            </label>
            <input
              ref={input}
              id="terminal-input"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="type help for commands"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="send"
            />
          </form>
        </div>
        <div className="chips" role="group" aria-label="Show a skill area or a command list">
          {Object.keys(data.skills).map((area) => (
            <button type="button" key={area} onClick={() => submit(`skills ${area}`)}>
              {area}
            </button>
          ))}
          <button type="button" onClick={() => submit("help")}>
            help
          </button>
        </div>
      </div>
    </div>
  );
}

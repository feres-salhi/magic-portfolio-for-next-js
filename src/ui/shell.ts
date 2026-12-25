// Pure terminal logic: no DOM, so `node --test` can run it.
export interface TermData {
  name: string;
  role: string;
  city: string;
  projects: { slug: string; title: string; summary: string; skills: string[]; repo: string }[];
  skills: Record<string, string[]>;
  files: Record<string, string>;
  contacts: { label: string; href: string }[];
  verify: { label: string; href: string };
  sections: readonly string[];
  flags: { text: string; hint: string; found: boolean }[];
}
export interface Line {
  text: string;
  href?: string;
}
export type Effect =
  | { type: "open"; slug: string }
  | { type: "go"; section: string }
  | { type: "lamp"; on: boolean }
  | { type: "view"; view: "text" | "3d" }
  | { type: "cv" }
  | { type: "clear" };
export interface Result {
  lines: Line[];
  cwd: string;
  effect?: Effect;
}

const HELP: [string, string][] = [
  ["help", "this list"],
  ["whoami", "name, role, location"],
  ["ls [dir]", "list files"],
  ["cd <dir>", "change directory"],
  ["cat <file>", "read a file"],
  ["projects", "all projects, with links"],
  ["open <project>", "open a project window"],
  ["skills [area]", "skills by area"],
  ["evidence <skill>", "projects that use a skill"],
  ["verify", "check my certificate at Coursera"],
  ["cv", "download my CV"],
  ["contact", "ways to reach me"],
  ["go <section>", "jump to a section"],
  ["lamp on|off", "the bench lamp (3D view)"],
  ["view text|3d", "switch the view"],
  ["flags", "the hidden flags you found"],
  ["clear", "empty the screen"],
];
export const COMMANDS = HELP.map(([c]) => c.split(" ")[0]);

const isDir = (d: TermData, path: string) => path === "" || Object.keys(d.files).some((f) => f.startsWith(`${path}/`));

export function resolve(cwd: string, arg: string): string {
  const parts = arg.startsWith("~") || arg.startsWith("/") ? [] : cwd.split("/");
  for (const p of arg.replace(/^~/, "").split("/")) {
    if (p === "..") parts.pop();
    else if (p && p !== ".") parts.push(p);
  }
  return parts.filter(Boolean).join("/");
}

function list(d: TermData, dir: string): string[] {
  const prefix = dir ? `${dir}/` : "";
  const out = new Set<string>();
  for (const f of Object.keys(d.files)) {
    if (!f.startsWith(prefix)) continue;
    const [head, ...rest] = f.slice(prefix.length).split("/");
    out.add(rest.length ? `${head}/` : head);
  }
  return [...out];
}

export function run(input: string, cwd: string, d: TermData): Result {
  const [cmd = "", ...rest] = input.trim().split(/\s+/);
  const arg = rest.join(" ");
  const out = (lines: (string | Line)[] = [], effect?: Effect, next = cwd): Result => ({
    lines: lines.map((l) => (typeof l === "string" ? { text: l } : l)),
    cwd: next,
    effect,
  });
  const find = (s: string) => d.projects.find((p) => p.slug === s.replace(/^.*\//, "").replace(/\.txt$/, ""));

  switch (cmd.toLowerCase()) {
    case "":
      return out();
    case "help":
      return out(HELP.map(([c, what]) => `${c.padEnd(18)}${what}`));
    case "whoami":
      return out([d.name, d.role, d.city]);
    case "ls": {
      const dir = resolve(cwd, arg || ".");
      if (Object.hasOwn(d.files, dir)) return out([arg]);
      if (!isDir(d, dir)) return out([`ls: no such directory: ${arg}`]);
      const names = list(d, dir);
      // folders of folders read better one per line, as on the baked laptop screen
      return out(dir && names.every((n) => n.endsWith("/")) ? names : [names.join("  ")]);
    }
    case "cd": {
      const dir = resolve(cwd, arg || "~");
      return isDir(d, dir) ? out([], undefined, dir) : out([`cd: no such directory: ${arg}`]);
    }
    case "cat": {
      if (!arg) return out(["cat: which file? Try ls."]);
      const path = resolve(cwd, arg);
      const file = Object.hasOwn(d.files, path) ? d.files[path] : undefined;
      if (file !== undefined) return out(file.split("\n"));
      return out([isDir(d, path) ? `cat: ${arg} is a directory` : `cat: no such file: ${arg}`]);
    }
    case "projects":
      return out(d.projects.map((p) => ({ text: `${p.slug.padEnd(32)}${p.title}`, href: `/work/${p.slug}` })));
    case "open": {
      const p = find(arg);
      return p ? out([`Opening ${p.title}.`], { type: "open", slug: p.slug }) : out(["open: unknown project. Try projects."]);
    }
    case "skills": {
      const areas = Object.entries(d.skills).filter(([a]) => a.toLowerCase().includes(arg.toLowerCase()));
      return out(areas.length ? areas.map(([a, s]) => `${a}: ${s.join(", ")}`) : [`skills: no area matches ${arg}`]);
    }
    case "evidence": {
      if (!arg) return out(["evidence: name a skill, for example: evidence docker"]);
      const q = arg.toLowerCase();
      const hits = d.projects.filter((p) => p.skills.some((s) => s.toLowerCase().includes(q)));
      return out(
        hits.length
          ? hits.map((p) => ({ text: p.title, href: `/work/${p.slug}` }))
          : [`No project here demonstrates "${arg}".`],
      );
    }
    case "verify":
      return out([{ text: d.verify.label, href: d.verify.href }]);
    case "cv":
      return out(["Downloading Fares_Salhi_CV.pdf."], { type: "cv" });
    case "contact":
      return out(d.contacts.map((c) => ({ text: c.label, href: c.href })));
    case "go": {
      const section = arg.toLowerCase();
      return d.sections.includes(section)
        ? out([], { type: "go", section })
        : out([`go: sections are ${d.sections.join(", ")}`]);
    }
    case "lamp":
      return arg === "on" || arg === "off"
        ? out([`Lamp ${arg}.`], { type: "lamp", on: arg === "on" })
        : out(["lamp: say on or off"]);
    case "view":
      return arg === "text" || arg === "3d"
        ? out([`Switching to the ${arg} view.`], { type: "view", view: arg })
        : out(["view: say text or 3d"]);
    case "flags": {
      const found = d.flags.filter((f) => f.found);
      const missing = d.flags.find((f) => !f.found);
      return out([
        `Flags ${found.length} of ${d.flags.length}`,
        ...found.map((f) => f.text),
        missing ? `Hint: ${missing.hint}` : "All flags found. Thanks for looking this closely.",
      ]);
    }
    case "clear":
      return out([], { type: "clear" });
    default:
      return out([`${cmd}: command not found. Type help.`]);
  }
}

/** Returns the completed input and, when several names fit, the candidates. */
export function complete(input: string, cwd: string, d: TermData): { value: string; options: string[] } {
  const words = input.split(" ");
  const last = words[words.length - 1];
  const cmd = words[0];
  let pool: string[] = [];
  let prefix = "";
  if (words.length === 1) pool = COMMANDS;
  else if (cmd === "cd" || cmd === "ls" || cmd === "cat") {
    const slash = last.lastIndexOf("/");
    prefix = last.slice(0, slash + 1);
    pool = list(d, resolve(cwd, prefix || "."));
    if (cmd !== "cat") pool = pool.filter((n) => n.endsWith("/"));
  } else if (cmd === "open") pool = d.projects.map((p) => p.slug);
  else if (cmd === "go") pool = [...d.sections];
  else if (cmd === "lamp") pool = ["on", "off"];
  else if (cmd === "view") pool = ["text", "3d"];

  const hits = pool.filter((n) => n.startsWith(last.slice(prefix.length)));
  if (!hits.length) return { value: input, options: [] };
  let common = hits[0];
  for (const h of hits) while (!h.startsWith(common)) common = common.slice(0, -1);
  const done = hits.length === 1 && !common.endsWith("/") ? `${common} ` : common;
  words[words.length - 1] = prefix + done;
  return { value: words.join(" "), options: hits.length > 1 ? hits : [] };
}

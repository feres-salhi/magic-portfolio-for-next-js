import assert from "node:assert/strict";
import { test } from "node:test";
import { complete, resolve, run, type TermData } from "./shell.ts";

const d: TermData = {
  name: "n", role: "r", city: "c",
  projects: [{ slug: "agentwarden", title: "AgentWarden", summary: "", skills: ["Docker"], repo: "" }],
  skills: { "AI security": ["promptfoo"] },
  files: { "about.txt": "hi", "skills/A/list.txt": "x", "skills/B/list.txt": "y", "projects/agentwarden.txt": "a\nb" },
  contacts: [], verify: { label: "v", href: "https://x" }, sections: ["arrival", "projects"],
  flags: [{ text: "flag{a}", hint: "low", found: true }, { text: "flag{b}", hint: "high", found: false }],
};

test("virtual files", () => {
  assert.equal(resolve("projects", "../about.txt"), "about.txt");
  assert.deepEqual(run("ls skills/", "", d).lines.map((l) => l.text), ["A/", "B/"]);
  assert.match(run("ls constructor", "", d).lines[0].text, /no such directory/);
  assert.equal(run("cd projects", "", d).cwd, "projects");
  assert.equal(run("cat agentwarden.txt", "projects", d).lines.length, 2);
  assert.match(run("cat __proto__", "", d).lines[0].text, /no such file/);
  assert.match(run("cd nope", "", d).lines[0].text, /no such directory/);
});

test("commands have effects", () => {
  assert.deepEqual(run("open agentwarden", "", d).effect, { type: "open", slug: "agentwarden" });
  assert.deepEqual(run("go projects", "", d).effect, { type: "go", section: "projects" });
  assert.equal(run("go mars", "", d).effect, undefined);
  assert.equal(run("evidence docker", "", d).lines[0].href, "/work/agentwarden");
  assert.match(run("rm -rf /", "", d).lines[0].text, /command not found/);
});

test("flags lists the found ones and hints at one missing", () => {
  const text = (data: TermData) => run("flags", "", data).lines.map((l) => l.text);
  assert.deepEqual(text(d), ["Flags 1 of 2", "flag{a}", "Hint: high"]);
  assert.deepEqual(text({ ...d, flags: d.flags.map((f) => ({ ...f, found: true })) }), [
    "Flags 2 of 2",
    "flag{a}",
    "flag{b}",
    "All flags found. Thanks for looking this closely.",
  ]);
});

test("completion", () => {
  assert.equal(complete("wh", "", d).value, "whoami ");
  assert.equal(complete("cat pro", "", d).value, "cat projects/");
  assert.equal(complete("cat projects/ag", "", d).value, "cat projects/agentwarden.txt ");
  assert.equal(complete("zz", "", d).value, "zz");
});

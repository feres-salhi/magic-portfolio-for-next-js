// Regenerates every PNG in ./out. Needs installed Chrome and playwright (not a repo dependency):
//   PLAYWRIGHT=<path to node_modules/playwright> node pipeline/graphics/render.mjs [name-filter]
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright");
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
mkdirSync(here("out"), { recursive: true });

const { person } = await import("../../src/content/profile.ts");
const { diagrams } = await import("../../src/content/diagrams.ts");

const C = {
  graphite: "#1a1e25",
  midnight: "#101a2e",
  slate: "#3a4557",
  paper: "#dfe4ea",
  signal: "#ff6a2b",
  radar: "#8fb9bd",
};

const face = (family, file, extra = "") =>
  `@font-face{font-family:${family};src:url(data:font/ttf;base64,${readFileSync(here(`fonts/${file}`)).toString("base64")});${extra}}`;
const FONTS = [
  face("Archivo", "Archivo.ttf", "font-weight:100 900;font-stretch:62% 125%;"),
  face("B612", "B612Mono-Regular.ttf"),
  face("B612", "B612Mono-Bold.ttf", "font-weight:700;"),
  face("Kalam", "Kalam-Regular.ttf"),
].join("");

// ---------- SVG helpers ----------
// w = weight, s = width axis (%)
const T = (x, y, str, size, { w = 500, s = 100, fill = C.paper, anchor = "start", font = "Archivo", extra = "" } = {}) =>
  `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" font-weight="${w}" style="font-stretch:${s}%" fill="${fill}" text-anchor="${anchor}" ${extra}>${str.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")}</text>`;
const lines = (x, y, arr, size, lh, o) => arr.map((l, i) => T(x, y + i * lh, l, size, o)).join("");
const R = (x, y, w, h, fill, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const P = (d, stroke, width, extra = "") => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" ${extra}/>`;
const grain = (w, h, opacity, freq = 0.8) =>
  `<filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="7"/><feColorMatrix type="saturate" values="0"/></filter>
   <rect width="${w}" height="${h}" filter="url(#g)" opacity="${opacity}" style="mix-blend-mode:soft-light"/>`;

// ---------- project motifs (100x100 box), shared by covers, spines and monitor icons ----------
const MOTIF = {
  // box within box, with a contained dot
  agentwarden: (c) =>
    P("M6 6H94V94H6Z", c, 3, 'stroke-dasharray="9 6"') + P("M24 24H76V76H24Z", c, 4) + `<circle cx="50" cy="50" r="10" fill="${c}"/>`,
  // clause checklist
  "cra-copilot": (c) =>
    [16, 42, 68].map((y, i) => P(`M8 ${y}h16v16H8Z`, c, 3.5) + P(`M36 ${y + 8}H${[92, 78, 86][i]}`, c, 5) + (i < 2 ? P(`M11 ${y + 8}l5 5 9-12`, c, 3.5) : "")).join(""),
  // alert timeline
  "elastic-siem-ai-soc-automation": (c) =>
    P("M4 76H96", c, 3) +
    [12, 24, 36, 48, 60, 72, 84].map((x, i) => R(x - 3, 76 - [14, 22, 12, 62, 18, 26, 10][i], 6, [14, 22, 12, 62, 18, 26, 10][i], c, i === 3 ? "" : 'opacity=".55"')).join("") +
    P("M48 4l8 8-8 8-8-8Z", c, 3),
  // marked-up page
  "susie-ai-compliance-review": (c) =>
    P("M18 6H66L82 22V94H18Z", c, 3.5) + [32, 46, 60, 74].map((y) => P(`M30 ${y}H70`, c, 3, 'opacity=".55"')).join("") + P("M26 46c0-12 48-12 48 0s-48 12-48 0Z", c, 3.5),
  // two tracks, one false
  "adsb-spoofing-detector": (c) =>
    P("M4 82Q40 78 62 50T96 12", c, 4) + P("M4 40L30 44 44 14 58 72 76 60 96 66", c, 3, 'stroke-dasharray="6 6" opacity=".75"') +
    `<path d="M96 12l-15 4 9 10Z" fill="${c}"/><circle cx="58" cy="72" r="6" fill="${c}"/>`,
  // broken bracket
  "ai-jailbreak-lab": (c) => P("M36 8H14V92H36", c, 6) + P("M64 8H86V38M86 62V92H64", c, 6) + P("M38 52L96 46", c, 3.5) + `<circle cx="38" cy="52" r="7" fill="${c}"/>`,
  // permission grid
  "ai-agent-permission-audit": (c) =>
    [0, 1, 2].flatMap((r) => [0, 1, 2].map((k) => {
      const on = [[1, 1, 0], [1, 0, 0], [0, 0, 1]][r][k];
      return R(10 + k * 29, 10 + r * 29, 22, 22, on ? c : "none", `stroke="${c}" stroke-width="3"`);
    })).join(""),
};
const motif = (slug, x, y, size, color) => `<g transform="translate(${x} ${y}) scale(${size / 100})" stroke-linejoin="round">${MOTIF[slug](color)}</g>`;

const BOOKS = [
  { slug: "agentwarden", short: "AgentWarden", cover: ["Agent", "Warden"], sub: ["Containment of", "an AI agent"], cloth: "#24344f", spine: 224 },
  { slug: "cra-copilot", short: "CRA Copilot", cover: ["CRA", "Copilot"], sub: ["Vulnerability reporting under", "the EU Cyber Resilience Act"], cloth: "#3f4f45", spine: 208 },
  { slug: "elastic-siem-ai-soc-automation", short: "SIEM SOC automation", cover: ["SIEM SOC", "automation"], sub: ["Detection and AI alert triage", "in a cloud mini SOC"], cloth: "#4a3550", spine: 208 },
  { slug: "susie-ai-compliance-review", short: "SÜSIE review", cover: ["SÜSIE", "review"], sub: ["AI-assisted compliance", "review of payroll software"], cloth: "#5a4a36", spine: 160 },
  { slug: "adsb-spoofing-detector", short: "ADS-B spoofing", cover: ["ADS-B", "spoofing"], sub: ["Spotting forged", "aircraft signals"], cloth: "#2c5560", spine: 176 },
  { slug: "ai-jailbreak-lab", short: "Jailbreak lab", cover: ["Jailbreak", "lab"], sub: ["Prompt injection,", "attack and defence"], cloth: "#5a2f33", spine: 128 },
  { slug: "ai-agent-permission-audit", short: "Permission audit", cover: ["Permission", "audit"], sub: ["What a desktop AI agent", "does without asking"], cloth: "#3a4557", spine: 128 },
];

const jobs = []; // [name, width, height, svg body]
const add = (name, w, h, body) => jobs.push([name, w, h, body]);

// ---------- books ----------
for (const b of BOOKS) {
  const size = Math.max(...b.cover.map((l) => l.length)) > 8 ? 140 : 168;
  add(`book-${b.slug}-cover`, 768, 1024,
    R(0, 0, 768, 1024, b.cloth) +
    P("M44 44H724V938H44Z", C.paper, 2, 'opacity=".35"') +
    lines(84, 86 + size, b.cover, size, size * 0.94, { w: 800, s: 72 }) +
    lines(86, 148 + size * 2, b.sub, 40, 52, { w: 450, s: 95, fill: "#c4ccd6" }) +
    motif(b.slug, 224, 540, 320, C.paper) +
    T(724 - 22, 916, "Fares Salhi", 30, { w: 600, s: 90, anchor: "end", fill: "#c4ccd6" }) +
    grain(768, 1024, 0.55) +
    R(0, 994, 768, 30, C.signal));

  const w = b.spine;
  const fs = Math.min(Math.round(w * 0.46), 78);
  add(`book-${b.slug}-spine`, w, 1024,
    R(0, 0, w, 1024, b.cloth) +
    R(0, 52, w, 3, C.paper, 'opacity=".5"') + R(0, 820, w, 3, C.paper, 'opacity=".5"') +
    `<g transform="translate(${w / 2} 88) rotate(90)">${T(0, fs * 0.35, b.short, fs, { w: 750, s: 72 })}</g>` +
    motif(b.slug, (w - Math.min(w * 0.64, 104)) / 2, 852, Math.min(w * 0.64, 104), C.paper) +
    `<linearGradient id="r" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".2" stop-color="#000" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>` +
    R(0, 0, w, 1024, "url(#r)") + grain(w, 1024, 0.55) +
    R(0, 994, w, 30, C.signal));
}

// ---------- awards: own typography, no facsimiles, no logos ----------
const INK = C.graphite, SOFT = "#4b5566";
const tab = (w, h) => R(w - 170, h - 26, 110, 26, C.signal);
const frame = (w, h, bg, inner) =>
  R(0, 0, w, h, bg) + P(`M48 48H${w - 48}V${h - 48}H48Z`, bg === C.paper ? INK : C.paper, 2, 'opacity=".4"') + inner + grain(w, h, 0.5) + tab(w, h);
const role = (x, y, label, fill) => T(x, y, label, 52, { w: 700, s: 85, fill }) + R(x, y + 22, 96, 7, fill);

add("award-hacker-contest", 1024, 1280, frame(1024, 1280, C.midnight,
  lines(100, 250, ["Hacker", "Contest"], 210, 188, { w: 850, s: 68 }) +
  lines(104, 540, ["usd AG and TU Darmstadt", "Winter semester 2026/27"], 46, 62, { fill: C.radar }) +
  // one cell per documented finding
  Array.from({ length: 16 }, (_, i) => R(104 + (i % 8) * 104, 680 + Math.floor(i / 8) * 104, 84, 84, "none", `stroke="${C.radar}" stroke-width="4"`) +
    P(`M${126 + (i % 8) * 104} ${722 + Math.floor(i / 8) * 104}h40`, C.radar, 6)).join("") +
  lines(104, 970, ["16 vulnerabilities documented"], 52, 0, { w: 650, s: 85 }) +
  T(104, 1030, "Penetration testing course", 40, { fill: C.radar }) +
  role(104, 1150, "Participant", C.paper)));

add("award-google-cyber", 1408, 1024, frame(1408, 1024, C.paper,
  T(110, 190, "Professional certificate", 48, { fill: SOFT, w: 550 }) +
  lines(104, 370, ["Google", "Cybersecurity"], 190, 172, { w: 850, s: 72, fill: INK }) +
  T(110, 660, "Professional Certificate, via Coursera", 50, { fill: INK, w: 550 }) +
  R(110, 724, 1188, 3, INK) +
  T(110, 800, "Fares Salhi", 58, { fill: INK, w: 700, s: 85 }) +
  T(1298, 800, "Completed 30 November 2026", 44, { fill: INK, anchor: "end" }) +
  T(110, 910, "Verify: coursera.org/verify/professional-cert/G82BV3VI0JGJ", 31, { fill: SOFT, font: "B612" })));

add("award-futury", 1280, 960, frame(1280, 960, "#2c5560",
  lines(104, 270, ["Futury", "Build Days"], 200, 180, { w: 850, s: 70 }) +
  T(110, 560, "2026, AI Edition", 62, { w: 600, s: 85 }) +
  lines(110, 650, ["Frankfurt, 26–27 October", "Team 10, security and privacy"], 48, 64, { fill: "#cfe0e2" }) +
  role(110, 840, "Certificate of Completion", C.paper) +
  // the team's block among the others
  Array.from({ length: 12 }, (_, i) => R(968 + (i % 3) * 76, 130 + Math.floor(i / 3) * 76, 56, 56, i === 9 ? C.paper : "none", `stroke="${C.paper}" stroke-width="3" opacity="${i === 9 ? 1 : 0.4}"`)).join("")));

add("award-gray-swan", 1024, 1024, frame(1024, 1024, C.paper,
  lines(100, 270, ["Gray Swan", "Arena"], 190, 172, { w: 850, s: 70, fill: INK }) +
  lines(106, 550, ["Indirect prompt injection", "challenge"], 56, 72, { fill: INK, w: 550 }) +
  // a page whose one line is an instruction in disguise
  [0, 1, 2, 3].map((i) => i === 2
    ? R(106, 680 + i * 46, 640, 20, INK)
    : P(`M106 ${690 + i * 46}H${[720, 800, 0, 560][i]}`, SOFT, 8, 'opacity=".45"')).join("") +
  role(106, 920, "Participant", INK)));

add("award-bac", 1024, 1280, frame(1024, 1280, C.paper,
  T(100, 250, "Baccalauréat", 156, { w: 850, s: 68, fill: INK }) +
  T(106, 340, "2023, with honors", 60, { w: 550, fill: INK }) +
  // 1000 dots, 7 filled: 0.7%
  Array.from({ length: 1000 }, (_, i) => `<circle cx="${111 + (i % 40) * 20.6}" cy="${430 + Math.floor(i / 40) * 20.6}" r="${i < 7 ? 8 : 4}" fill="${i < 7 ? INK : "#8d97a6"}"/>`).join("") +
  T(100, 1110, "Top 0.7%", 160, { w: 850, s: 75, fill: INK }) +
  T(106, 1180, "nationwide", 56, { fill: SOFT })));

// ---------- bench note ----------
add("bench-note", 1024, 768,
  R(0, 0, 1024, 768, "#e9e6dc") +
  Array.from({ length: 9 }, (_, i) => R(0, 150 + i * 70, 1024, 2, "#9fb0c4", 'opacity=".35"')).join("") +
  `<g transform="rotate(-2 512 384)">${lines(512, 360, ["Hardware projects", "are still underway."], 108, 152, { font: "Kalam", w: 400, fill: "#1d2f66", anchor: "middle" })}
   ${P("M250 572q260 -22 520 -10", "#1d2f66", 5, 'stroke-linecap="round"')}</g>` +
  grain(1024, 768, 0.6, 0.5) +
  `<g transform="rotate(-38 110 80)">${R(-60, 40, 340, 84, "#cfc3a0", 'opacity=".72"')}</g>`);

// ---------- orange notebook: cover, and the open page the About me text is laid over ----------
add("notebook-cover", 768, 1024,
  R(0, 0, 768, 1024, "#c9521f") +
  R(96, 0, 34, 1024, "#1a1e25", 'opacity=".22"') +
  P("M186 70H712V954H186Z", "#fff4ea", 3, 'opacity=".55"') +
  lines(230, 330, ["About", "me"], 190, 176, { w: 850, s: 72, fill: "#fff6ee" }) +
  R(234, 572, 150, 12, "#1a1e25") +
  T(232, 700, person.name, 86, { w: 700, s: 80, fill: "#fff6ee" }) +
  grain(768, 1024, 0.6));

add("notebook-page", 768, 1048,
  R(0, 0, 768, 1048, "#cbc8be") +
  Array.from({ length: 13 }, (_, i) => R(0, 250 + i * 60, 768, 2, "#8795ab", 'opacity=".45"')).join("") +
  R(84, 0, 3, 1048, "#c9521f", 'opacity=".6"') +
  T(120, 140, "About me", 92, { w: 800, s: 75, fill: "#1a1e25" }) +
  T(122, 202, person.name, 46, { w: 500, fill: "#3a4557" }) +
  grain(768, 1048, 0.5, 0.5));

// ---------- left wall poster: his own line ----------
{
  const set = ["I build software,", "attack it,", "fix what breaks", "and keep the evidence."];
  assert.equal(set.join(" "), person.line, "poster lines no longer match person.line");
  add("poster", 1300, 880,
    R(0, 0, 1300, 880, "#e4e1d8") +
    lines(96, 208, set.slice(0, 3), 150, 160, { w: 850, s: 72, fill: C.graphite }) +
    T(96, 688, set[3], 116, { w: 850, s: 68, fill: C.graphite }) +
    R(96, 742, 180, 14, C.signal) +
    T(96, 826, person.name, 48, { w: 600, s: 85, fill: "#4b5566" }) +
    grain(1300, 880, 0.45));
}

// ---------- front wall board: the AgentWarden architecture, from src/content/diagrams.ts ----------
{
  const d = diagrams.agentwarden;
  const wrap = (str, max) => str.split(" ").reduce((out, word) => {
    const last = out.length - 1;
    if (last >= 0 && `${out[last]} ${word}`.length <= max) out[last] += ` ${word}`;
    else out.push(word);
    return out;
  }, []);
  const TONE = { guard: C.radar, stop: C.signal, person: C.paper };
  const W = 500, GAP = 58;
  const cell = (stage, i) => {
    const x = 42 + (i % 3) * (W + GAP), y = i < 3 ? 208 : 604, h = i < 3 ? 334 : 318;
    let body = "", top = y;
    if (stage.via) {
      const via = wrap(stage.via, 28);
      body += lines(x, y + 28 - (via.length - 1) * 30, via, 28, 30, { fill: C.radar, font: "B612" });
      top = y + 46;
    }
    let inner = y + h - top, ix = x, iw = W;
    if (stage.frame) {
      const label = wrap(stage.frame, 34);
      body += R(x, top, W, inner, "none", `stroke="${C.paper}" stroke-width="3" stroke-dasharray="18 12"`) +
        lines(x + 22, top + 40, label, 30, 36, { w: 650, s: 90 });
      top += 22 + label.length * 36; ix += 16; iw -= 32; inner = y + h - top - 16;
    }
    const bh = (inner - (stage.boxes.length - 1) * 14) / stage.boxes.length;
    stage.boxes.forEach((b, k) => {
      const by = top + k * (bh + 14), note = b.note ? wrap(b.note, 33) : [];
      const block = 46 + note.length * 34, ty = by + (bh - block) / 2 + 36;
      body += R(ix, by, iw, bh, "#16233c", `stroke="${TONE[b.tone] ?? C.slate}" stroke-width="${b.tone ? 6 : 3}"`) +
        T(ix + iw / 2, ty, b.name, 42, { w: 750, s: 82, anchor: "middle" }) +
        lines(ix + iw / 2, ty + 40, note, 29, 34, { s: 92, fill: "#b9d4d7", anchor: "middle" });
    });
    // arrow to the next stage: along the row, or back to the start of the second row
    if (i === 2) body += P(`M${x + W / 2} ${y + h + 4}V${y + h + 18}H${42 + W / 2}V${y + h + 28}`, C.radar, 5, 'marker-end="url(#a)"');
    else if (i < d.stages.length - 1) body += P(`M${x + W + 6} ${y + h / 2 + 20}h${GAP - 18}`, C.radar, 6, 'marker-end="url(#a)"');
    return body;
  };
  add("board-agentwarden", 1700, 950,
    `<defs><marker id="a" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10Z" fill="${C.radar}"/></marker></defs>` +
    R(0, 0, 1700, 950, C.midnight) +
    T(42, 96, "AgentWarden architecture", 76, { w: 800, s: 75 }) +
    lines(42, 146, wrap(d.caption, 100), 34, 42, { fill: "#b9d4d7" }) +
    d.stages.map(cell).join("") +
    grain(1700, 950, 0.3));
}

// ---------- desk mat: 3300x1440 = 1.65 x 0.72 m (2 px per mm), top edge = far edge of the desk ----------
const KEEP_OUT = { monitor: [1300, 0, 2000, 430], keyboard: [1180, 940, 1920, 1260], mouse: [2030, 970, 2210, 1270], laptop: [2640, 520, 3300, 1340], phone: [400, 420, 660, 700], notebook: [0, 800, 440, 1400] };
{
  const ink = "#b9d4d7", dim = C.radar;
  const box = (x, y, w, h, title, sub = [], { fill = "#16233c", size = 62 } = {}) =>
    R(x, y, w, h, fill, `stroke="${dim}" stroke-width="4"`) +
    T(x + w / 2, y + (sub.length ? 76 : h / 2 + size * 0.34), title, size, { w: 700, s: 80, fill: C.paper, anchor: "middle" }) +
    lines(x + w / 2, y + 128, sub, 38, 48, { s: 90, fill: ink, anchor: "middle" });
  const wire = (d, extra = "") => P(d, dim, 5, `marker-end="url(#a)" ${extra}`);
  const lab = (x, y, s, o = {}) => T(x, y, s, 40, { fill: ink, font: "B612", ...o });
  let grid = "";
  for (let x = 50; x < 3300; x += 100) grid += R(x, 0, x % 500 === 50 ? 3 : 1, 1440, dim, `opacity="${x % 500 === 50 ? 0.14 : 0.09}"`);
  for (let y = 20; y < 1440; y += 100) grid += R(0, y, 3300, y % 500 === 20 ? 3 : 1, dim, `opacity="${y % 500 === 20 ? 0.14 : 0.09}"`);
  add("desk-mat", 3300, 1440,
    `<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10Z" fill="${dim}"/></marker></defs>` +
    R(0, 0, 3300, 1440, C.midnight) + grid +
    P("M36 36H3264V1404H36Z", dim, 3, 'opacity=".5"') +
    // sandbox
    R(800, 500, 380, 440, "none", `stroke="${ink}" stroke-width="5" stroke-dasharray="26 16"`) +
    T(820, 815, "Docker sandbox", 50, { w: 750, s: 80 }) +
    T(820, 866, "read-only, non-root,", 28, { fill: ink, font: "B612" }) + T(820, 906, "no capabilities", 28, { fill: ink, font: "B612" }) +
    box(110, 90, 500, 180, "promptfoo", ["13 cases, 12 attacks"]) +
    box(110, 300, 500, 110, "Task", [], { size: 54 }) +
    box(820, 540, 340, 200, "AI agent", ["Claude Haiku 4.5", "+ tool loop"]) +
    box(1240, 540, 360, 200, "Gateway", ["run_tool"]) +
    box(800, 990, 340, 200, "Tools", ["list_files,", "read_file"]) +
    box(860, 190, 460, 200, "OPA policy", ["deny by default"]) +
    box(2030, 540, 500, 180, "audit.jsonl", ["every decision"]) +
    box(2050, 130, 560, 250, "Sentry", ["watchdog on the host,", "out of band"]) +
    box(2790, 410, 420, 110, "Alloy", [], { size: 54 }) +
    box(2790, 250, 420, 110, "Loki", [], { size: 54 }) +
    box(2790, 90, 420, 110, "Grafana", [], { size: 54 }) +
    wire("M360 270V296") + wire("M610 355H720V640H816") + wire("M1160 640H1236") + wire("M1320 740V900H1170V1090H1144") +
    wire("M1300 540V394") + wire("M1260 390V536", 'stroke-dasharray="14 12"') +
    lab(1240, 440, "allow or deny?", { anchor: "end" }) +
    wire("M1600 630H2026") + wire("M2280 536V384") +
    wire("M2530 580H2650V465H2786") + wire("M3000 410V364") + wire("M3000 250V204") +
    // docker kill: from Sentry, under the monitor stand, back into the sandbox
    P("M2050 330H2010V462H1000V496", C.paper, 7, 'stroke-dasharray="20 12" marker-end="url(#a)"') +
    T(1420, 516, "docker kill", 44, { font: "B612", w: 700 }) +
    // finding
    T(1650, 840, "SECRETS.ENV got through once.", 40, { font: "B612" }) +
    T(1650, 896, "lower() in the policy closed it.", 40, { font: "B612" }) +
    // title block
    R(2225, 960, 400, 190, "#16233c", `stroke="${dim}" stroke-width="4"`) +
    T(2255, 1048, "AgentWarden", 66, { w: 800, s: 75 }) +
    T(2250, 1110, "final run: 13/13", 34, { fill: ink, font: "B612" }) +
    grain(3300, 1440, 0.35));
}

// ---------- monitor ----------
{
  const tile = (b, i) => {
    const row = i < 4 ? 0 : 1, x = 80 + (row ? 180 : 0) + (i - row * 4) * 360, y = 170 + row * 340;
    return R(x + 75, y, 210, 190, "#18243d", `rx="14" stroke="${C.slate}" stroke-width="2"`) +
      motif(b.slug, x + 120, y + 35, 120, C.paper) +
      T(x + 180, y + 250, b.short, 34, { w: 600, s: 90, anchor: "middle" });
  };
  add("screen-monitor", 1600, 900,
    R(0, 0, 1600, 900, C.midnight) +
    Array.from({ length: 6 }, (_, i) => `<circle cx="1420" cy="960" r="${180 + i * 170}" fill="none" stroke="${C.radar}" stroke-width="2" opacity=".09"/>`).join("") +
    R(0, 0, 1600, 76, "#0b1323") +
    T(40, 50, "Projects", 34, { w: 700, s: 90 }) +
    T(1560, 50, "7 items", 26, { fill: C.radar, anchor: "end", font: "B612" }) +
    BOOKS.map(tile).join(""));
}

// ---------- laptop terminal ----------
{
  const mono = { font: "B612" };
  const prompt = (y, cmd) =>
    `<text x="60" y="${y}" font-family="B612" font-size="38" xml:space="preserve"><tspan fill="${C.radar}" font-weight="700">fares@workspace:~$</tspan><tspan fill="${C.paper}"> ${cmd}</tspan></text>`;
  add("screen-laptop", 1600, 1000,
    R(0, 0, 1600, 1000, "#0b1220") +
    prompt(100, "ls") +
    T(60, 164, "about/  projects/  skills/  education/  contact/", 34, mono) +
    prompt(264, "ls skills/") +
    lines(60, 328, ["Programming/", "Cybersecurity/", "AI-Security/", "Cloud/", "Development/", "Tools/"], 34, 58, mono) +
    prompt(742, "") +
    R(520, 710, 22, 42, C.paper) +
    T(60, 930, "type help for commands", 30, { font: "B612", fill: "#7d8aa0" }));
}

// ---------- phone ----------
{
  const G = {
    LinkedIn: "M50 46a16 16 0 1 0 0-32 16 16 0 0 0 0 32ZM18 86c0-20 14-30 32-30s32 10 32 30",
    GitHub: "M34 24L10 50l24 26M66 24l24 26-24 26M57 16L43 84",
    Email: "M10 22H90V78H10ZM12 26L50 56 88 26",
    Instagram: "M12 18H88V68H44L24 86V68H12ZM30 36H70M30 50H56",
    Education: "M50 20L94 40 50 60 6 40ZM24 50V72c14 12 38 12 52 0V50M88 43V70",
    CV: "M22 8H62L80 26V92H22ZM60 8V28H80M34 46H66M34 60H66M34 74H52",
  };
  const rows = ["LinkedIn", "GitHub", "Email", "Instagram", "Education", "CV"];
  // large type only: on the desk the phone is a few dozen pixels wide, the real links are laid over it on focus
  add("screen-phone", 900, 1950,
    R(0, 0, 900, 1950, C.midnight) +
    T(60, 250, "Contact", 230, { w: 850, s: 70 }) +
    T(66, 340, "Fares Salhi", 72, { w: 600, fill: C.radar }) +
    rows.map((name, i) => {
      const y = 420 + i * 240;
      return R(60, y, 780, 3, C.slate) +
        `<circle cx="150" cy="${y + 120}" r="90" fill="#1c2945"/>` +
        `<g transform="translate(100 ${y + 70})">${P(G[name], C.paper, 8, 'stroke-linejoin="round" stroke-linecap="round"')}</g>` +
        T(280, y + 158, name, 112, { w: 700, s: 75 });
    }).join("") +
    R(60, 1860, 780, 3, C.slate));
}

// ---------- render + checks ----------
const only = process.argv[2] ?? "";
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
const problems = [];
for (const [name, w, h, body] of jobs.filter(([n]) => n.includes(only))) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>${FONTS}body{margin:0}svg{display:block;text-rendering:geometricPrecision}</style><svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`);
  await page.evaluate(() => document.fonts.ready);
  const boxes = await page.evaluate(() => [...document.querySelectorAll("text")].filter((t) => t.textContent).map((t) => {
    const r = t.getBoundingClientRect();
    return { s: t.textContent, x0: r.left, x1: r.right, y0: r.top, y1: r.bottom };
  }));
  for (const b of boxes) {
    // line boxes include ascender/descender space, so only the sides and keep-outs are strict
    if (b.x0 < 0 || b.x1 > w + 1) problems.push(`${name}: "${b.s}" overflows`);
    if (name === "desk-mat")
      for (const [k, [x0, y0, x1, y1]] of Object.entries(KEEP_OUT))
        if (b.x0 < x1 && b.x1 > x0 && b.y0 < y1 && b.y1 > y0) problems.push(`${name}: "${b.s}" under the ${k}`);
  }
  await page.screenshot({ path: here(`out/${name}.png`) });
}
await browser.close();
assert.deepEqual(problems, []);
console.log(`rendered ${jobs.filter(([n]) => n.includes(only)).length} files`);

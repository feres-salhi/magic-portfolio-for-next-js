import type { Slug } from "@/content/projects";

/** The project motifs of pipeline/graphics/render.mjs (book covers and monitor texture), 100x100. */
const line = (d: string, width: number, extra?: React.SVGProps<SVGPathElement>) => <path d={d} fill="none" strokeWidth={width} {...extra} />;
const BARS = [14, 22, 12, 62, 18, 26, 10];
const GRID = ["110", "100", "001"];

const MOTIF: Record<Slug, React.ReactNode> = {
  agentwarden: (
    <>
      {line("M6 6H94V94H6Z", 3, { strokeDasharray: "9 6" })}
      {line("M24 24H76V76H24Z", 4)}
      <circle cx="50" cy="50" r="10" fill="currentColor" stroke="none" />
    </>
  ),
  "cra-copilot": [16, 42, 68].map((y, i) => (
    <g key={y}>
      {line(`M8 ${y}h16v16H8Z`, 3.5)}
      {line(`M36 ${y + 8}H${[92, 78, 86][i]}`, 5)}
      {i < 2 && line(`M11 ${y + 8}l5 5 9-12`, 3.5)}
    </g>
  )),
  "elastic-siem-ai-soc-automation": (
    <>
      {line("M4 76H96", 3)}
      {BARS.map((h, i) => (
        <rect key={h} x={9 + i * 12} y={76 - h} width="6" height={h} fill="currentColor" stroke="none" opacity={i === 3 ? 1 : 0.55} />
      ))}
      {line("M48 4l8 8-8 8-8-8Z", 3)}
    </>
  ),
  "susie-ai-compliance-review": (
    <>
      {line("M18 6H66L82 22V94H18Z", 3.5)}
      {[32, 46, 60, 74].map((y) => (
        <path key={y} d={`M30 ${y}H70`} fill="none" strokeWidth="3" opacity=".55" />
      ))}
      {line("M26 46c0-12 48-12 48 0s-48 12-48 0Z", 3.5)}
    </>
  ),
  "adsb-spoofing-detector": (
    <>
      {line("M4 82Q40 78 62 50T96 12", 4)}
      {line("M4 40L30 44 44 14 58 72 76 60 96 66", 3, { strokeDasharray: "6 6", opacity: 0.75 })}
      <path d="M96 12l-15 4 9 10Z" fill="currentColor" stroke="none" />
      <circle cx="58" cy="72" r="6" fill="currentColor" stroke="none" />
    </>
  ),
  "ai-jailbreak-lab": (
    <>
      {line("M36 8H14V92H36", 6)}
      {line("M64 8H86V38M86 62V92H64", 6)}
      {line("M38 52L96 46", 3.5)}
      <circle cx="38" cy="52" r="7" fill="currentColor" stroke="none" />
    </>
  ),
  "ai-agent-permission-audit": GRID.flatMap((row, r) =>
    [...row].map((on, k) => (
      <rect key={`${r}${k}`} x={10 + k * 29} y={10 + r * 29} width="22" height="22" fill={on === "1" ? "currentColor" : "none"} strokeWidth="3" />
    )),
  ),
};

export function Motif({ slug }: { slug: Slug }) {
  return (
    <svg className="motif" viewBox="0 0 100 100" stroke="currentColor" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {MOTIF[slug]}
    </svg>
  );
}

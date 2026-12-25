# QA report, 25 December 2026

Tested as a local production build (`npm run build`, `npm start`) in Chrome with a real GPU on a Windows 11 laptop (Core i5-13420H, Intel UHD). Nothing here was measured on Vercel or on a physical phone.

Repeat the main checks: `PLAYWRIGHT=<path to playwright> node tests/smoke.cjs` (38 s) and `npm test`.

## Status after the fixes

Findings 1 to 13 are fixed. Smoke checks 19 of 19, unit tests 10 of 10, `npm audit` 0. Findings 14 and 15 are open: 14 is a decision for the client, 15 is cosmetic. The axe scan, the full keyboard walk and the 320x256 check were run before the fixes; afterwards only the points covered by the smoke checks and Lighthouse were repeated.

## Performance

Constant-speed scroll through the whole page in 22 s, frame times from `requestAnimationFrame`, 60 Hz display:

| Window | Average | 99th percentile | Longest frame | Pixel ratio |
|---|---|---|---|---|
| 1440x900 | 58.7 to 60 fps (3 runs) | 17.1 ms | 33 ms; 483 ms once in 3 runs, cause not found | 1.0 |
| 1920x1080 | 60 fps | 17.0 ms | 33 ms | 1.0 |
| 390x844, touch, CPU slowed 4x | 59.9 fps | 17.0 ms | 34 ms | 1.5 |

Frames drawn while idle, over 3 s: 0. The phone row uses this laptop's GPU, so it says nothing about a phone's GPU.

Lighthouse, local, gzip:

| Page | Performance | Accessibility | Best practices | SEO | LCP | Blocking time | CLS |
|---|---|---|---|---|---|---|---|
| Home, mobile | 86 to 89 (3 runs) | 100 | 100 | 100 | 0.9 to 1.0 s | 440 to 570 ms | 0 |
| Home, desktop | 97 | 100 | 100 | 100 | 0.3 s | 140 ms | 0 |
| Project page, mobile | 100 | 100 | 100 | 100 | 0.8 s | 40 ms | 0 |

Old live site: mobile 86, LCP 3.6 s; desktop 96, LCP 0.8 s, CLS 0.103. It was measured over the internet and the new one locally, so compare the loading times again after release. The blocking time on the phone profile comes from starting React and the 3D room. Decoding textures off the main thread cut it from 990 ms. The accessibility, best-practice, SEO and desktop scores were taken just before that last change.

Room download 2.8 MB, fetched after the text. Text view: no room files.

## Security

- No secrets in the source, the build or the git history (pattern search for common key formats, not a full scanner).
- `npm audit`: 0. No API routes, no cookies, no third-party requests, no source maps.
- Every page has its own content security policy with hashed scripts; `script-src` has no `unsafe-inline` or `unsafe-eval`.
- Raw HTML is inserted in two places only, both with constant or escaped data (`layout.tsx`, `jsonld.tsx`). Terminal input is rendered as text.
- Semgrep and CodeQL were not run: Windows Smart App Control blocks the Semgrep tool on this machine.

## First round, before the fixes

### Findings

| # | Sev | Finding and repro | Where |
|---|---|---|---|
| 1 | High | **Closing a project window jumps to the last nav target.** Click nav "Library", scroll up to Projects, open a project, press Esc: the page goes back to Library (y 2115 to 6115). Same from `open cra-copilot` in the terminal (Skills to Library). Likely cause: the `#library` hash written by `go()` plus `history.back()`. | `src/ui/nav.ts:24`, `:58-59` |
| 2a | High | **Keyboard focus lands on invisible controls.** Tab from the top at 1440x900 or 1024x768: first project link, "Programming" chip and LinkedIn row have opacity 0 while focused (3 s transition delay). Fails WCAG 2.4.7. | `src/app/globals.css:330-332` |
| 2b | High | **1024 px wide: project list and terminal are blank for over 3 s** after arriving at the stop. The skills panel shows a large empty box. | same |
| 2c | High | **If the JS chunks fail to load, the project, terminal and phone content stays invisible for good** at 1024 px and up: the inline gate has already set `data-view="3d"`, and nothing ever sets `data-current`. | `globals.css:330`, `src/app/layout.tsx:19` |
| 3 | High | **Every 3D/text switch leaks a WebGL context.** 20 switches: 16 live contexts, then Chrome warns "Too many active WebGL contexts" and evicts the oldest. `dispose()` never calls `forceContextLoss()`. | `src/three/index.ts:80-96` |
| 4 | High | **Below 600 px there is no 3D/text switch.** 390x844 and 360x800: the button is hidden and nothing replaces it. A phone user cannot leave 3D, and a Save-Data phone cannot enter it. | `globals.css:103` |
| 5 | High | **Refresh with a project window open breaks history.** Reload: window gone, scroll position lost. Open another project, press Esc: the first project's window appears again. | `src/ui/nav.ts:53-59`, `src/ui/ProjectDialog.tsx:32` |
| 6 | Med | **Award frames do nothing visible.** Touch 390x844: tap a frame, focus goes `achievements-title`, `award-bac`, then `main` takes it. Desktop 1440x900: click the Baccalauréat frame, the row is focused at y=882 of 900, below what can be seen (`preventScroll`). | `src/ui/Stage.tsx:14-16` |
| 7 | Med | **The terminal input is skipped by forward Tab** (3D and text view): the form is `hidden` until Skills is reached and typing ends, so Tab goes from the last project link to the chips. Shift+Tab finds it afterwards. | `src/ui/Terminal.tsx:44`, `:171` |
| 8 | Med | **Position is lost** after "Read the case study" then browser Back (y 2155 to 53), after switching view (Skills to another section) and after WebGL context loss (Library ends 2,200 px away). | `src/ui/Stage.tsx:68-75`, `nav.ts` |
| 9 | Med | **Reflow fails at 320x256** (400 % zoom): the home page scrolls sideways by 85 px (terminal hint and skills table). The two-column landscape rule applies. | `globals.css:217` |
| 10 | Med | **Garbled sentence** on the CRA case study: "...five runtime modules in scope. Drafting, approval and alerts were added later and are not covered (v1.7.0, Claude Haiku 5.5, quick mode): 11 findings". The version bracket now describes the wrong thing. | `src/content/work/cra-copilot.mdx:25` |
| 11 | Med | **Without JavaScript the page has no side padding or section spacing** (text touches the edges at 390 px), and the terminal input, chips and "Copy address" are shown but dead. | `globals.css:233` (styles need `data-view`) |
| 12 | Low | `ls constructor`, `ls __proto__`, `ls toString` print the argument instead of "no such directory". | `src/ui/shell.ts:89-93` |
| 13 | Low | `GET /%E0%A4%A` crashes the local preview server (URIError). It did so once in this round; restarted. Vercel does not use this file. | `scripts/serve.mjs:15` |
| 14 | Low | Screenshots show a Windows folder path (permission-audit `uploaded.webp`, CRA terminal shots). SIEM `cover-01.jpg` is a Gmail message view (French UI, mail count). No keys, phone or address seen. | `public/images/projects/` |
| 15 | Low | At 1024 px the baked laptop screen and the real terminal sit side by side; the baked "type help for commands" looks clickable. | design |

### Results

| Area | Check | Result |
|---|---|---|
| Functional | 7 books, 5 awards, 3 screens, 7 markers, lamp clickable at 1440x900 with a mouse | pass (awards: see 6) |
| Functional | Lamp visibly changes light; `lamp off` | pass |
| Functional | Tap a book on touch 390x844 / tap an award | pass / fail (6) |
| Functional | Every nav item, and jumps both ways at 1440, 1920, 390 | pass |
| Functional | All terminal commands, bad input, 3,000 characters, `<script>`, `<img onerror>`, Tab, history | pass (except 12) |
| Functional | Window: open, Close, Esc, backdrop, Back, Forward, focus return | pass |
| Functional | Window: scroll kept, refresh, case study then Back | fail (1, 5, 8) |
| Functional | View choice persists over reload and navigation | pass |
| Functional | `/about#experience`, `#projects`, `#achievements`; `/#library`, `#contact`, `#skills` | pass |
| Functional | CV download, sha256 starts f1e5e599 | pass |
| Functional | `/blog*`, `/gallery` 308 to `/work`; 404 for unknown and old `/api/*` | pass (local emulation) |
| Functional | Copy address | pass |
| A11y | axe-core: 9 stops, open window, all routes, text view, reduced motion | pass, 0 violations. Without reduced motion, axe flags diagram text while its entry animation runs; not a real failure |
| A11y | One `h1`, one `main`, no skipped heading level (text view, 11 routes) | pass |
| A11y | Keyboard walk, 4 layouts: order, ring | ring pass; visibility fail (2a); terminal (7). 390 and text view: nothing hidden |
| A11y | Focus under header | pass |
| A11y | Window focus stays out of page content, returns to opener; tour menu Esc returns focus | pass |
| A11y | Reduced motion: instant jumps, terminal present, 0 frames idle | pass |
| A11y | 320x640 and 200 % zoom (6 routes) / 320x256 | pass / fail (9) |
| A11y | Forced colours: panels, terminal, shelf, diagram | pass (nav shows an underline on every item) |
| A11y | Targets under 24 px | pass (only inline text links) |
| Responsive | Screenshots looked at: 1920, 1440, 1366, 1024, 768x1024, 390, 360, 844x390 | no horizontal overflow; issues 2b, 4, 15. 1440 and 1920 compose well; phone layout (room above, text below) reads clearly |
| Failure | WebGL off; `room.glb`, atlas or `anchors.json` 404 | pass, text view |
| Failure | Context lost, then restored | pass (restores to 3D); lost for 3 s falls to text, see 8 |
| Failure | Scene hanging 30 s+ | pass for the current stop after 3 s (2b) |
| Failure | JS chunks 404 | fail (2c) |
| Failure | JavaScript off | content readable, layout fail (11) |
| Failure | Save-Data: text view, 0 scene requests, 3D on demand | pass (not reachable on phones, 4) |
| Content | Site text and room artwork against `CONTENT_INVENTORY.md` | pass except 10. |
| Links | 16 internal; 12 external return 200 | pass. Gray Swan 429 and LinkedIn 999 block bots: not verified |
| Security | Secret patterns in `out/`, diff and untracked files | pass |
| Security | CSP on all 12 HTML files: every inline script hashed, no `unsafe-inline`/`unsafe-eval` in `script-src` (`wasm-unsafe-eval` present), no inline handlers | pass |
| Security | Headers from `vercel.json`: nosniff, DENY, Referrer-Policy, Permissions-Policy, frame-ancestors | pass (local). HSTS comes from Vercel: not tested |
| Security | `target=_blank` without rel; source maps; third-party requests; cookies | pass, none |
| Security | `npm audit`, with and without dev | pass, 0 |
| Security | EXIF/XMP/text chunks in 28 images; PDF author/path metadata (plain-text search only) | pass |
| SEO | Titles, descriptions, www canonical, OG image 200, sitemap, robots, 404 noindex | pass |
| SEO | JSON-LD parses (ProfilePage, TechArticle) | pass; not run through a rich-results validator |
| Leaks | DOM canvas count 1, listeners flat, heap 6.7 to 8.2 MB over 20 switches | pass except contexts (3) |
| Leaks | 20 window open/close cycles | pass (7 to 8 MB) |
| Performance | No idle frames over 5 s | pass |

## Not tested

- Any physical phone, Safari, iOS, Firefox, Edge. Swipe scrolling.
- NVDA or another screen reader.
- The Vercel deployment: headers, redirects, caching, HSTS.

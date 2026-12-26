# QA report, 26 December 2026

The full-screen room (branch `room-v2`), tested as a local production build (`npm run build`, `npm start`) in Chrome with a real GPU on a Windows 11 laptop (Core i5-13420H, Intel UHD). Nothing here was measured on Vercel or on a physical phone.

Repeat the checks: `npm run typecheck`, `npm test`, and `PLAYWRIGHT=<path to playwright> node tests/smoke.cjs [group ...]`.

## Result

Typecheck clean, 29 unit tests, all browser groups pass (holo, http, pages, nav, items, a11y, screens, text, motion, sizes, extras, contrast, news, camera, exits1 to exits3), `npm audit` 0.

## Smoothness

Turns, zooms and flights between items, final textures, 60 Hz display:

| Window | Frames under 20 ms | 99th percentile | Longest frame |
|---|---|---|---|
| 1920x1200 | 99.87% | 17.0 ms | 33 ms |
| 1536x960, pixel ratio 1.25 | 99.81% | 16.9 ms | 50 ms |
| 1440x900 | 99.68% | 17.2 ms | 50 ms |

About 30 frames a second while only the news moves; none in a hidden tab. Four restarts of the room use no more memory.

With the AgentWarden hologram running (1440x820, Intel UHD, 8 s per step, three steps, and the flight with its build-up): 100% of frames under 20 ms, 99th percentile 17.0 ms, longest 17.8 ms.

## Loading

| Lighthouse | Performance | Accessibility | Best practices | SEO | LCP | Blocking time | CLS |
|---|---|---|---|---|---|---|---|
| Home, desktop | 100 | 100 | 100 | 100 | 0.3 s | 20 ms | 0 |
| Home, mobile, connection really slowed down | 84 to 86 (2 runs) | 100 | 100 | 100 | 2.3 s | 270 to 330 ms | 0 |
| Home, mobile, default estimate | 58 to 61 (3 runs) | 100 | 100 | 100 | 28.1 s | 550 to 640 ms | 0 |

The default estimate ignores full-screen pictures and takes the first-visit hint as the main content, which only appears once the room is live. In reality the picture of the room comes first, and from 0.8 s a message says that the room is still loading.

A phone downloads 4.4 MB in total (26 December). Measured the day before with 4.9 MB: until the room can be used: 5.6 s at 9 Mbit/s, 26 s at 1.6 Mbit/s. The picture is there after 0.6 s and 2.6 s.

## What the browser groups cover

- **Camera:** 360 degrees by mouse, finger, keys and buttons; the view stays; walking stays inside; interrupted flights without a jump; typing in the terminal never moves the camera; Ctrl and wheel is left to the browser.
- **Leaving:** all 19 items by button, Escape, Back, wheel and a click on empty space return to exactly the same view. Five books and awards fill the view and leave no empty space to click.
- **Holograms:** visible in the first view, label, own address, words and scene on the same step in every frame, both explanations, pause, arrows, Space, drag, exact return, memory after closing, direct link, still pictures with reduced motion, text view.
- **News:** real headlines, rotation, ticker, pause, links, refresh after 10 minutes, one feed down, all feeds down, markup shown as text.
- **Opening picture:** 0 px shift against the live room at seven sizes, for both the start and the home view.
- **Fallbacks:** no WebGL2, no JavaScript, failed room file, reduced motion, blocked storage.
- **Seven window sizes:** 1920x1080, 1440x900, 1024x768, 768x1024, 390x844, 360x800, 844x390.

## Known limits

- On phones the touch areas of the contact phone and the notebook meet, so one corner of the 44 px square around each belongs to the neighbour.

## Not tested

- Any physical phone or tablet, Safari, iOS, Firefox, Edge.
- A real screen reader. Names, roles, focus and contrast were checked by script.
- Vercel: `/api/news` as a function, its 10-minute cache, headers, redirects.
- How the room sound is perceived.

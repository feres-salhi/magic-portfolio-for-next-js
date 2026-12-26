# QA report, 26 December 2026

The full-screen room (branch `room-v2`), tested as a local production build (`npm run build`, `npm start`) in Chrome with a real GPU on a Windows 11 laptop (Core i5-13420H, Intel UHD). Nothing here was measured on Vercel or on a physical phone.

Repeat the checks: `npm run typecheck`, `npm test`, and `PLAYWRIGHT=<path to playwright> node tests/smoke.cjs [group ...]`.

## Result

Typecheck clean, 30 unit tests, all browser groups pass (visible1 to visible3, http, pages, text, motion, nav, items, a11y, contrast, sizes, screens, camera, extras, news, holo, exits1 to exits3, loops1, loops2).

## Smoothness

One of the eight holograms after the other, opened by direct switch, 4.5 s each including the flight and the build-up, 60 Hz display:

| Device | Middle frame | 99th percentile | Longest frame |
|---|---|---|---|
| Laptop, Intel UHD, 1440x820 | 16.7 ms | 18 to 24 ms | 35 to 76 ms, while opening |
| Emulated phone, processor slowed 4 times | 16.6 to 16.9 ms | 24 to 34 ms | 66 to 320 ms, while opening |
| Emulated phone, processor slowed 6 times (measured before the opening was spread over frames) | 16.2 to 16.7 ms | 24 to 34 ms | 122 to 609 ms, while opening |

The emulation slows the processor, not the graphics card. Opening all eight twice: 94 geometries after the first and the second round, textures 18 and 19.

## Loading

Local server with a slowed connection. Normal 4G is 9 Mbit/s, slow 4G 1.6 Mbit/s; the phone also has its processor slowed 4 times.

| | Picture with the name | Room usable | Target | Second visit | Target |
|---|---|---|---|---|---|
| Laptop, normal 4G | 0.8 s | 2.3 s | 3 s, met | 0.7 s | 1.5 s, met |
| Laptop, slow 4G | 2.7 s | 7.8 s | 9 s, met | 0.8 s | 1.5 s, met |
| Phone, normal 4G | 0.8 to 1.1 s | 3.2 to 3.4 s | 3 s, **missed** | 2.4 to 2.5 s | 1.5 s, **missed** |
| Phone, slow 4G | 1.8 s | 8.4 s | 9 s, met | 2.5 s | 1.5 s, **missed** |

- After the notebook was rebuilt, the version before and the new one were measured in turn on the emulated phone, normal 4G, with the laptop slower than on the first day: before 3.8 to 4.2 s (one run 8.6 s), after 3.4 to 4.7 s. The download grew by 3 kB. On slow 4G: before 8.6 and 9.0 s, after 8.9 and 9.8 s.
- The first view needs 1.3 to 1.4 MB. A second visit downloads 29 kB.
- The slowed phone has tasks of 130 to 250 ms while loading, target 100 ms, **missed**. What remains is starting React and three.js, and the first drawing of the room.
- On the slowed phone the second visit is limited by the processor, not by the network.

## Browsers

- **Chrome:** everything in this report.
- **Firefox 1440x900:** room, all eight holograms, exit, no errors.
- **WebKit, the engine of Safari (Windows build):** room, all eight holograms, exit, no errors. This build has no AVIF decoder, so it was given WebP copies of the textures. It also loses any WebGL canvas that is resized, even on an empty test page, so the pictures were taken with a canvas of fixed size. Neither says anything about Safari on Apple devices.

## What the browser groups cover

- **Visible text (visible1 to visible3):** every item of the room is opened at 1920x1080, 1440x900 and 390x844, with every page of the notebook and every step of all eight holograms. Each text must be painted, opaque, large enough, inside the window (or reachable by scrolling) and not covered. Then every section of the text view. With the earlier fault put back on purpose, an empty notebook, the group fails.
- **Notebook:** two pages on laptops with the room beside them, one on phones; page edge, buttons, arrow keys, swipe; the paper really turns.
- **Camera:** 360 degrees by mouse, finger, keys and buttons; the view stays; walking stays inside; interrupted flights without a jump; typing in the terminal never moves the camera; Ctrl and wheel is left to the browser.
- **Leaving:** all 26 items by button, Escape, Back, wheel and a click on empty space return to exactly the same view. Three books fill the view and leave no empty space to click.
- **Holograms:** visible in the first view, label, own address, words and scene on the same step in every frame, pause, arrows, Space, drag, direct switch, exact return, memory after opening all twice, direct link, playing with reduced motion, text view. All eight play two full loops in real time without input.
- **News:** real headlines, rotation, ticker, pause, links, refresh after 10 minutes, one feed down, all feeds down, markup shown as text.
- **Opening picture:** 0 px shift against the live room at seven sizes, for both the start and the home view.
- **Fallbacks:** no WebGL2 (picture with links), no JavaScript, failed room file, reduced motion, blocked storage.
- **Seven window sizes:** 1920x1080, 1440x900, 1024x768, 768x1024, 390x844, 360x800, 844x390.

## Known limits

- On phones the touch areas of the contact phone and the notebook meet, so one corner of the 44 px square around each belongs to the neighbour.
- On phones the Work page of the notebook is longer than the screen and scrolls.

## Not tested

- Any physical phone or tablet, Safari and iOS on Apple devices, Edge.
- A real screen reader. Names, roles, focus and contrast were checked by script.
- Vercel: `/api/news` as a function, its 10-minute cache, headers, redirects.
- How the sounds are perceived.

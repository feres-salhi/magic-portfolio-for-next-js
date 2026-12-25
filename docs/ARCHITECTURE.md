# Architecture

## Decisions

1. **Keep Next.js on the existing Vercel project.** Domain, build settings and rollback stay as they are. All pages are prerendered (`output: "export"`). One server function exists: `/api/news`.
2. **Bake the light in Blender Cycles.** At runtime the room is unlit textured geometry: no lights, no shadow maps, no post-processing. This is both the realistic option and the cheap one; the target machine has Intel UHD graphics.
3. **The room is a place, not a background.** In the 3D view it fills the window, the page does not scroll, and the visitor drives the camera. Nothing covers the room except a slim header, the small controls and, while an item is open, one caption.
4. **The content is still the DOM.** Every text is server-rendered in `src/app/page.tsx`. The 3D view hides it visually and keeps it for search engines and screen readers; the text view shows it as a normal page.
5. **Screens are real DOM.** Monitor, laptop, phone, notebook and news list are HTML laid over the object when the camera has arrived head-on. Text stays sharp, links are links, focus works. If the object would be too small to read, the same element grows into a full view.
6. **Few dependencies.** `next react react-dom three`, MDX at build time. The camera needs two easing formulas and a quaternion slerp, not a library.

## Camera (`src/three/camera.ts`, `transition.ts`, `math.ts`)

States: `intro`, `free`, `travelling`, `focused`.

- **free** holds yaw, pitch, position and zoom. Drag, keys, wheel, pinch and the buttons change them; position stays inside the `walk` box of `anchors.json`.
- **A flight** blends position with `lerp(p0 + v0*T*g(t), p1, smootherstep)` plus a small arc, and rotation with slerp plus the angular speed it started with. Because the starting speed is part of the formula, a new click or an exit in mid-flight continues without a jump.
- **Exit** returns to the stored free view, bit for bit.
- An item's pose comes from its node: the node's +Z faces the viewer, `w` and `h` are its size, and `fitFace` finds the distance at which it fits between header and caption.

## Who may change what

| State | Written by |
|---|---|
| `focus`, URL hash, browser history | `src/ui/nav.ts` only |
| `camera`, `hovered` | `src/three` (keyboard focus in `Hud.tsx` also sets `hovered`) |
| `lampOn`, `newsPaused`, `flags`, `openProject` | the interface |

Entering an item from the room adds one history entry; going from item to item replaces it. So the browser Back button always leads to the room. Values that change every frame never enter React: the label over an item is moved directly.

`src/state/items.ts` lists everything that can be opened: id (also the URL hash), node name in the model, label.

## The room (`pipeline/room`)

`build.py` holds every position, `bake.py` renders light into textures, `pack.mjs` compresses them, `poster.cjs` takes the opening pictures from the finished room. Five texture atlases (`room`, `desk`, `side`, `print`, `wall`), each with a `base` image and, where it matters, a `lamp` image (the bench lamp alone); the shader adds them in linear light. Furniture models and surface textures are from Poly Haven, CC0. Everything else is made by the scripts.

## Opening picture

A small script in the head decides before the first paint: 3D or text, opening shot or home view. The picture is a render of the live room, and its CSS height follows the same field-of-view formula as the camera, so the live room fades in exactly over it at any window size.

## News

`lib/feeds.mjs` reads a fixed list of RSS feeds and is used by both `api/news.mjs` (Vercel) and `scripts/serve.mjs` (local). `src/state/news.ts` fetches it every 10 minutes and keeps the last good answer in the browser. `src/three/news.ts` draws headlines on canvas textures, `src/ui/News.tsx` renders the list as React text. Headlines are untrusted: never inserted as HTML, links must be https and on the publisher's own host. See DEPLOYMENT.md.

## Routes

`/` room. `/about` full profile. `/work`, `/work/[slug]` long reads. `/blog`, `/gallery` redirect to `/work`. `/Fares_Salhi_CV.pdf` unchanged path and bytes.

## Fallbacks

WebGL2 present and no Save-Data: 3D. Reduced motion: the picture changes in a short fade instead of a flight, and the ticker does not move. No WebGL2, context lost for good, failed files: the picture of the room on top and the text view below. "Text view" is always in the header.

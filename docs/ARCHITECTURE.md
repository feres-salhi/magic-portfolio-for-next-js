# Architecture

## Decisions

1. **Keep Next.js on the existing Vercel project.** Domain, build settings and rollback stay as they are. All pages are statically prerendered. No API routes at all.
2. **Remove the template** (Once UI, MDX runtime, Sass, blog, gallery, all `/api/*`). `/api/og/proxy` and `/api/og/fetch` are unauthenticated fetchers: today anyone can serve any URL's content from faressalhi.com.
3. **Bake the light in Blender Cycles.** At runtime the room is unlit textured geometry: no lights, no shadow maps, no post-processing passes. This is both the realistic option and the cheap one. The test machine has Intel UHD graphics.
4. **The content is the DOM; the room is behind it.** Each scene is a real `<section>` with server-rendered text. The canvas is a fixed, `aria-hidden` layer. If WebGL is missing, fails or is declined, the same page is a normal readable page. There is one source of content, not two.
5. **Screens are real DOM.** The monitor, laptop and phone interfaces are HTML elements laid over the 3D screen as a plain rectangle once the camera has settled head-on in front of it. Text stays sharp, links are links, focus works. Where the projected screen would be under 560 px wide (phone: 220 px), the interface stays in the page panel instead.
6. **Native scroll.** The browser scrolls; the camera reads the position. Nothing calls `preventDefault` on wheel or touch.
7. **Few dependencies.** `next react react-dom three` and MDX at build time. No React Three Fiber, GSAP, Drei, Theatre or Spline: the camera needs a spline and a damper (about 60 lines), and each library costs bundle weight.

## The room

Built by `pipeline/room/build.py`, which holds every position. `docs/reviews/RULINGS.md` defines the contract between the room file, the 3D code and the interface: node names, `anchors.json`, texture encoding, docking and picking.

Four texture atlases (`room`, `desk`, `side`, `print`), each with a `base` image (night, lamps and screens on) and a `lamp` image (the bench lamp alone). The shader adds them in linear light, so switching the lamp is one number. Furniture models (desk lamp, armchair, cabinet, side table, plant) and surface textures are from Poly Haven, CC0. Everything else is modelled by the script.

## State

`src/state/store.ts`: current scene, view mode, ready, hovered object, open project, lamp. Values that change every frame never enter React.

## Routes

`/` room. `/about` full conventional profile (the text alternative, also the CV-style page). `/work`, `/work/[slug]` long reads, existing URLs preserved, two added (`ai-jailbreak-lab`, `ai-agent-permission-audit`). `/blog`, `/gallery` redirect to `/work`. `/Fares_Salhi_CV.pdf` unchanged path and bytes.

## Fallback ladder

WebGL2 present and no Save-Data: 3D. `prefers-reduced-motion`: 3D still image per scene with cuts, no travel. No WebGL2, context lost, load failure or user choice: text mode, same DOM.

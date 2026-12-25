# faressalhi.com

Portfolio of Fares Salhi: a full-screen 3D room the visitor can move around in. All content is also ordinary HTML; the room is optional.

## Commands

    npm run dev        local development
    npm run build      static export to out/, then a CSP is added to every page
    npm start          serve out/ with the headers and redirects from vercel.json
    npm run typecheck
    npm test

## Layout

    src/content/     all text: profile, projects, diagrams, long reads (MDX)
    src/ui/          interface: header, terminal, project window, stage host
    src/three/       the room (loaded only when the browser can run it)
    src/state/       the few values both sides share
    src/app/         routes: /, /about, /work, /work/[slug]
    public/scene/    the baked model and textures
    api/             /api/news: headlines from a fixed list of feeds
    pipeline/room/   builds and bakes the room in Blender
    scripts/         CSP step and local preview server
    tests/           browser checks

The content security policy is written per page by `scripts/csp.mjs`, because the inline scripts differ between pages. Other headers and redirects are in `vercel.json`. Do not add `script-src` there: the two policies would intersect and block the hashed scripts.

To add a project: an entry in `src/content/projects.ts`, a diagram in `diagrams.ts`, a text in `src/content/work/<slug>.mdx`, and the sizes of its images in `images.json`.

Fonts: Archivo and B612 Mono, SIL Open Font License, texts in `public/graphics/fonts/`.
See `LICENSE` for the licence of this repository.

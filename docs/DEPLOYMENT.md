# Deployment and rollback

Production is the Vercel project behind faressalhi.com. A push to `main` deploys at once. The domain, DNS and project settings do not change for this release.

The build command stays `npm run build`: it also writes the content security policy into each page, so it must not be replaced by `next build`. `vercel.json` holds headers, redirects and the settings of the one function.

## The news endpoint

The site is a static export, and Next.js route handlers do not run at request time in an export. Vercel builds any file in the root `api/` folder as its own function, whatever the framework does, so `/api/news` is `api/news.mjs`. This was the simplest supported option: no change of framework preset, no second project, no server for the pages.

- **Input:** none. The feed list is fixed in `lib/feeds.mjs`; the URL cannot name another source.
- **Limits:** 5 s and 1 MB per feed, 6 headlines per feed, https links on the publisher's own host only, no DTDs, a linear-time parser.
- **Cache:** the CDN keeps an answer for 10 minutes, then serves the old one while it fetches a new one, and keeps serving the old one for up to a day if fetching fails. If a feed fails, the others are used.
- **Locally:** `npm start` serves the same code at the same address.

Checked here: a local `vercel build` (in a Linux container) produces the static site and the function. Only a preview can prove: that the function runs online, that the feeds answer Vercel's servers (some sites block data centres), and that the CDN caches as configured.

### Permission to show headlines

The site shows headline, source, time and a link, never article text or images.

| Source | What its terms say |
|---|---|
| TechCrunch | RSS use allowed with attribution and link |
| NIST | allowed, credit requested |
| CISA | linking allowed, headlines not mentioned |
| The Hacker News | no terms found |
| BleepingComputer | page blocked to automated reading; search summaries say written permission is needed for redistribution. **Decide before publishing** |

To remove a source, delete its line in `lib/feeds.mjs`.

## Release

1. Push the branch `room-v2`. Vercel builds a preview (only visible when signed in to Vercel).
2. On the preview check: the room loads, `/api/news` answers with current headlines, a second request shows `x-vercel-cache: HIT`, the CV downloads, `/blog` redirects to `/work`, Back closes an item, an unknown address shows the 404 page, the console is clean. Then open it on a real phone.
3. Merge into `main`.
4. Repeat step 2 on https://www.faressalhi.com.

## Rollback

Fast: Vercel dashboard, Deployments, pick the last deployment before the release, "Instant Rollback". Then revert the merge on `main`, or the next push brings the new version back.

The version before the redesign is commit `d4773d3`. Do not go back to `2b56af6` or older: it contains the open proxy.

## Rebuilding the room

Needed only when an object, light or artwork changes. Blender 4.5 LTS; about an hour at full quality on the laptop used here.

    PLAYWRIGHT=<playwright> node pipeline/graphics/render.mjs
    sh pipeline/room/bake.sh <blender> <assets dir> <work dir> 2048 64
    TOOLS=<node_modules with sharp and @gltf-transform/cli> node pipeline/room/pack.mjs <work dir>/bake
    npm run build && npm start
    PLAYWRIGHT=<playwright> SHARP=<sharp> node pipeline/room/poster.cjs     (then copy the printed factors to .poster in globals.css, and build again)

`<assets dir>` holds the Poly Haven downloads and is not in the repository: `desk_lamp_arm_01`, `modern_arm_chair_01`, `drawer_cabinet`, `side_table_01`, `potted_plant_04` as 2k glTF, and `tex/` with the maps named in `build.py`. Camera poses alone: edit `poses.json` and run the last three commands. For a quick look use `256 4` instead of `2048 64` (one minute).

# Deployment and rollback

Production is the Vercel project behind faressalhi.com. A push to `main` deploys at once. The domain, DNS and project settings do not change for this release.

What changes for Vercel: the site becomes a static export. `vercel.json` adds headers and redirects. The build command stays `npm run build`, which also writes the content security policy into each page, so it must not be replaced by `next build`.

## Release

1. Push the branch `workspace-3d`. Vercel builds a preview (only visible when signed in to Vercel).
2. On the preview check: the room loads, the CV downloads, `/blog` redirects to `/work`, an unknown address shows the 404 page, and the browser console is clean.
3. Merge into `main`.
4. Repeat step 2 on https://www.faressalhi.com.

## Rollback

Fast: Vercel dashboard, Deployments, pick the last deployment before the release, "Instant Rollback". Then revert the merge on `main`, or the next push brings the new version back.

The version before the redesign is commit `d4773d3`. Do not go back to `2b56af6` or older: it contains the open proxy.

## Rebuilding the room

Needed only when an object, light or artwork changes. Blender 4.5 LTS; about 40 minutes at full quality on the laptop used here.

    PLAYWRIGHT=<node_modules/playwright> node pipeline/graphics/render.mjs
    sh pipeline/room/bake.sh <blender> <assets dir> <work dir> 2048 48
    TOOLS=<node_modules with sharp and @gltf-transform/cli> node pipeline/room/pack.mjs <work dir>/bake

`<assets dir>` holds the Poly Haven downloads and is not in the repository: `desk_lamp_arm_01`, `modern_arm_chair_01`, `drawer_cabinet`, `side_table_01`, `potted_plant_04` as 2k glTF, and `tex/` with the diffuse, roughness and normal maps named in `build.py`. Camera poses alone: edit `poses.json` and run only the last command.

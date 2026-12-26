# Performance plan

Target machine: laptop with Intel UHD graphics, 1920x1200. Results are in QA_REPORT.md.

| Budget | Target |
|---|---|
| Frames during turns and zooms | 60 fps, 99% under 20 ms |
| JS for first paint | under 150 kB gzip (Next and React alone are about 136) |
| 3D code (lazy) | under 260 kB gzip |
| Picture of the room with the name | under 1 s on 4G (9 Mbit/s), under 3 s on slow 4G (1.6 Mbit/s) |
| Room usable | under 3 s and under 9 s; second visit under 1.5 s |
| Longest task on a mid-range phone | under 100 ms |
| Triangles, draw calls | under 250k, under 60 |
| CLS | under 0.05 |

## Rules

- The inline script in the head asks for the picture first, then for the 3D code and the files of the first view, before React has started.
- Work before the first view is cut into small tasks (`breathe()` in `load.ts`): one texture, one shelf object, twelve meshes at a time.
- Resolution gives way before smoothness: when half of the last eight moving frames take over 20 ms, the pixel ratio drops a step; after three smooth seconds it rises again. A resting camera gets full sharpness.
- The news ticker and the small lights redraw at 30 fps, and only while they are in view. A hidden tab draws nothing.
- No React state per frame. Labels follow the camera by direct style changes.
- Textures are decoded off the main thread and uploaded one at a time before the room appears.
- Everything made for the GPU is released when the view is left, including the context.

## Loading in stages

1. The picture of the room (43 to 104 kB).
2. The model (558 kB, gzip) and all atlases at 1024 px: together about 1.3 MB with code. The room is usable.
3. 2048 px textures, swapped in while the camera moves in or stands still.
4. 4096 px for the printed artwork, on strong devices only.

Holograms load when their object is hovered or opened.

The five 2048 px atlases are 1.4 MB as WebP and 0.5 MB as AVIF, without a visible difference in the room (compared by eye, not measured). The first pictures stay WebP, which decodes faster.

## Quality levels (`src/three/quality.ts`)

| | low | medium | high |
|---|---|---|---|
| Pixels at rest | 0.8 M | 2.2 M | 3.7 M |
| Largest texture | 1024 | 2048 | 4096 |
| Particles and small parts | 35% | 70% | 100% |

The start level comes from memory, processor, touch and Save-Data. After that the measured frame times decide, in both directions. A phone never starts on high: its memory is shared with every other app.

## Texture format

KTX2 was tested, because it needs far less graphics memory:

| Printed artwork, 4096 px | Download (wall / print) | PSNR | Graphics memory each |
|---|---|---|---|
| WebP | 1.4 / 2.2 MB | 46 / 43 dB | about 85 MB |
| KTX2, ETC1S | 1.4 / 1.9 MB | 39 / 36 dB | 11 to 21 MB |
| KTX2, UASTC with RDO | 7.0 / 8.2 MB | 46 / 44 dB | about 21 MB |

**Not used:** the Basis transcoder that three.js ships builds functions from strings, which needs `unsafe-eval`. The content security policy stays strict instead. Worth another look when the transcoder is built without dynamic code.

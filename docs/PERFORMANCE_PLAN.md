# Performance plan

Target machine: laptop with Intel UHD graphics, 1920x1200. Results are in QA_REPORT.md.

| Budget | Target |
|---|---|
| Frames during turns and zooms | 60 fps, 99% under 20 ms |
| JS for first paint | under 150 kB gzip (Next and React alone are about 136) |
| 3D code (lazy) | under 260 kB gzip |
| Room download | phone under 5 MB in total |
| Triangles, draw calls | under 250k, under 60 |
| CLS | under 0.05 |

## Rules

- The opening picture is shown first; the 3D code is requested when the browser is idle.
- Resolution gives way before smoothness: when half of the last eight moving frames take over 20 ms, the pixel ratio drops a step; after three smooth seconds it rises again. A resting camera gets full sharpness.
- The news ticker and the small lights redraw at 30 fps, and only while they are in view. A hidden tab draws nothing.
- No React state per frame. Labels follow the camera by direct style changes.
- Textures are decoded off the main thread and uploaded one at a time before the room appears.
- Everything made for the GPU is released when the view is left, including the context.

## Textures

All devices start with five 2048 px atlases (and up to four 1024 px lamp images). Laptops then load the printed artwork (`print`, `wall`) at 4096 px and swap it in while the camera is still. Phones and visitors with Save-Data keep 2048.

KTX2 was tested, because it needs far less graphics memory:

| Printed artwork, 4096 px | Download (wall / print) | PSNR | Graphics memory each |
|---|---|---|---|
| WebP | 1.4 / 2.2 MB | 46 / 43 dB | about 85 MB |
| KTX2, ETC1S | 1.4 / 1.9 MB | 39 / 36 dB | 11 to 21 MB |
| KTX2, UASTC with RDO | 7.0 / 8.2 MB | 46 / 44 dB | about 21 MB |

**Not used:** the Basis transcoder that three.js ships builds functions from strings, which needs `unsafe-eval`. The content security policy stays strict instead. Worth another look when the transcoder is built without dynamic code.

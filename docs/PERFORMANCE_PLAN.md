# Performance plan

Baseline of the old site (Lighthouse, 25 Dec 2026): mobile 86, LCP 3.6 s, TBT 190 ms. Desktop 96, LCP 0.8 s, CLS 0.103.

| Budget | Target |
|---|---|
| HTML text readable | before any 3D code is requested |
| JS for first paint | under 150 kB gzip (was 130; Next and React alone are about 136) |
| 3D code (lazy) | under 260 kB gzip |
| Room download | desktop under 6 MB, mobile under 3 MB |
| Triangles | under 250k |
| Draw calls | under 60 |
| Textures | 2048 base and 1024 lamp images, four atlases, all devices |
| Idle | zero frames rendered when nothing moves |
| CLS | under 0.05 |

Rules: render on demand; no React state per frame; pixel ratio starts at min(device, 1.5) and steps down when the measured frame time stays above 20 ms while moving, up again never within a session; textures upload before the reveal so the first camera move does not hitch; context loss switches to text mode.

Measured on this laptop (Intel UHD), plus Chrome device emulation with CPU throttling. No physical phone is connected, so real-device numbers will be reported as untested, not estimated.

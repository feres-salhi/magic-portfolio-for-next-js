# Project plan

Client: Fares Salhi. Domain: faressalhi.com (unchanged). Branch: `room-v2`. `main` deploys production, so nothing is merged without the client's explicit go-ahead.

## Concept

Three directions were compared.

| Direction | Idea | Verdict |
|---|---|---|
| A. The evidence room | A real engineer's room at night. Every object worth opening carries a numbered orange evidence marker, the tent-shaped kind used in forensics | **Chosen** |
| B. Approach control | An ADS-B radar room; projects are aircraft tracks | Strong image, but one project would define a person whose work is broader |
| C. Exploded blueprint | The room as a drawing that assembles itself | Beautiful once, slow to use, weak on "realistic" |

Why A: Fares's own line is "I build software, attack it, fix what breaks and keep the evidence."

The second version (`room-v2`) keeps the room and drops the numbered markers and the scroll tour: the visitor moves freely, and every item opens where it stands.

## Phases

- [x] 0 Reconnaissance (CONTENT_INVENTORY and research notes, kept out of the public repository)
- [x] 1 Architecture review (notes kept locally)
- [x] 2 Room: Blender build, light bake, export
- [x] 3 Runtime: canvas, camera, baked materials, screen surfaces
- [x] 4 Interface: content, project windows, terminal, phone, reading pages, text version
- [x] 5 Integration and art-direction passes
- [x] 6 QA: devices, performance, accessibility, security, SEO
- [x] 7 Full-screen room: free camera, items that open in place, live news, complete 360 degrees
- [ ] 8 Client sign-off, then production

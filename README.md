# cesium-portal

Portal/NetGL compatible Cesium for layered Earth, Moon and Mars in space apps.

A [CesiumJS](https://cesium.com/platform/cesiumjs/) page made to be a
**guest**: a host page embeds it in a cross-origin iframe, and
[portal-netgl](https://github.com/pablo-mayrgundter/portal) replays its WebGL
calls into the host's own canvas, so Cesium's Earth and the host's scene share
one picture, one camera and one depth test. The first host is
[Bldrs Share](https://bldrs.ai)'s Earth layer, which draws terrain and
imagery under a building or city model
([bldrs-ai/Share#2403](https://github.com/bldrs-ai/Share/issues/2403); design:
Share's `design/tracks/apps-t301/earth.md`).

![Cesium's Earth replayed into a bare WebGL2 host canvas, 2,000 km over 46.9° N, 8.25° E](docs/smoke.png)

*The smoke host (`smoke.html`): Cesium in the iframe, drawn into the host's
canvas over portal-netgl, from the host's camera.*

## How a host drives it

The host owns the camera and the frame. Cesium's render loop and inputs are
off; the guest renders one frame per tick, from the host's camera. The
messages, on top of NetGL's own traffic, are typed in
[`src/protocol.ts`](src/protocol.ts):

| Direction | Message | What |
|---|---|---|
| guest → host | `earth:ready` | protocol version, Cesium version |
| host → guest | `earth:config` | imagery (`osm`, `naturalEarth`), atmosphere on or off |
| host → guest | `earth:tick` | the host camera in ECEF metres (position, direction, up, vertical fov, optional near and far), the canvas size, optional time for the sun |
| guest → host | `earth:rendered` | the frame for a tick has been posted; `tilesLoaded` says whether a host that paints on demand can stop ticking |
| guest → host | `earth:credits` | data credits the host must show (OSM's, and Cesium's) |
| guest → host | `earth:error` | an error the host should surface |

The camera is set directly (position, direction, up, right), never through
`camera.setView`, which turned it by ~5° near a straight-down view
(portal-netgl DESIGN.md, "Lessons from celestiary's Cesium layers").

## Who may embed it

Only the origins in [`src/hostOrigin.ts`](src/hostOrigin.ts): bldrs.ai, Share's
deploy previews (an anchored pattern), and local dev. The guest's GL runs in
the host's context and the host drives its camera, so it answers no one else;
opened directly, it draws nothing and says so.

## Develop

```sh
npm install
npm run dev     # copies Cesium's build into public/cesium/, serves on :5191
```

Open <http://localhost:5191/smoke.html> for the smoke host. `npm test` runs the
unit tests, `npm run check` type-checks, `npm run build` writes `dist/`.

## Deploy

`.github/workflows/pages.yml` builds and publishes `dist/` to GitHub Pages on
every push to `main`. Pages must be enabled with "GitHub Actions" as the source.

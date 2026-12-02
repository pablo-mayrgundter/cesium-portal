# cesium-portal

Portal/NetGL compatible Cesium for layered Earth, Moon and Mars in space apps.

This repository is the **hosting** for celestiary's Cesium guest page. The page
is served by GitHub Pages at:

**https://pablo-mayrgundter.github.io/cesium-portal/cesium-guest.html**

## Where the code is

Not here. `main` holds only this README. The guest page's source is in
[celestiary/web](https://github.com/celestiary/web):

- `js/cesium-guest/`: the page itself (`guest.js`, its status and messages).
- `js/scene/cesium/cesiumBody.js`: Cesium's setup (imagery, terrain, ion,
  shaders), shared with celestiary's same-page Cesium layer (`?cesium=page`), so
  the two can't drift.
- The design: [design/CesiumGuest.md](https://github.com/celestiary/web/blob/main/design/CesiumGuest.md),
  and its [Hosting](https://github.com/celestiary/web/blob/main/design/CesiumGuest.md#hosting)
  section for why the page is served from here.

## What's on `gh-pages`

The built guest, which is what Pages serves:

- `cesium-guest.html`, and its bundle in `cesium-guest/`
- `cesium/`: Cesium's own assets and workers
- `pr-preview/pr-<n>/`: a celestiary PR's own guest, removed when the PR closes

celestiary/web's CI writes it
([`.github/workflows/cesium-guest.yml`](https://github.com/celestiary/web/blob/main/.github/workflows/cesium-guest.yml)):
it builds celestiary, copies out the guest's files and pushes them here with a
deploy key. Each merge to celestiary's `main` redeploys the root. Don't commit
to `gh-pages` by hand: the next deploy replaces it.

## Why a separate site

`*.github.io` is on the [Public Suffix List](https://publicsuffix.org/), so
`pablo-mayrgundter.github.io` is a different *site* from `celestiary.org`.
Chromium and Firefox run a cross-site iframe in its own process, so Cesium's
JavaScript runs off celestiary's main thread. The page is a
[NetGL](https://github.com/pablo-mayrgundter/portal) guest: celestiary sends it
the camera each frame, and replays the WebGL2 calls it records into its own
context, where Cesium's globe is composited with celestiary's scene by depth.

The page only answers hosts on its allowed list (celestiary.org and local
development; `CESIUM_GUEST_HOSTS` in celestiary's `js/cesium-guest/origins.js`).

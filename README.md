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

- `cesium-guest.html`, and its bundle in `cesium-guest/`: main's latest
- `cesium/`: Cesium's own assets and workers
- `v<N>/`: the latest build of main that speaks the guest's protocol version N
  (`GUEST_VERSION`), kept when main moves on, for hosts that pin a version
  (`v9/cesium-guest.html`); older `v*/` copies are never deleted
- `cesium-guest-protocol.d.ts`: the messages' TypeScript types, beside each copy
- `example-host/`: a standalone three.js host for the guest, beside each copy
- `pr-preview/pr-<n>/`: a celestiary PR's own guest, removed when the PR closes

celestiary/web's CI writes it
([`.github/workflows/cesium-guest.yml`](https://github.com/celestiary/web/blob/main/.github/workflows/cesium-guest.yml)):
it builds celestiary, copies out the guest's files and pushes them here with a
deploy key. Each merge to celestiary's `main` redeploys the root. Don't commit
to `gh-pages` by hand: the next deploy replaces it.

## Using it from another app

The page is a guest any host on its allow-list can embed (celestiary.org,
Bldrs Share, this github.io site, local development): the contract (URL
parameters, messages, frame-ends, colour and depth, versions) is
[design/CesiumGuestAPI.md](https://github.com/celestiary/web/blob/main/design/CesiumGuestAPI.md),
and `example-host/` is a host to start from. Pin a `v<N>/` copy and check the
status's `guest` version. A new host is added to the allow-list in
celestiary's build (`js/cesium-guest/origins.js`), never by a URL.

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

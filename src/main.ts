// The guest page. An ordinary CesiumWidget plus portal-netgl's shim, so its
// WebGL calls replay into the host's canvas, and the host's camera and clock.
//
// Cesium is loaded as the prebuilt global from public/cesium/Cesium.js
// (scripts/copy-cesium.mjs); only its types are imported.

import type * as CesiumNS from 'cesium'
import { makeNetGLCesiumGuest, parentTransport } from '@pablo-mayrgundter/portal-netgl/core'
import { creditsFor } from './credits'
import { parentOriginCandidates, resolveHostOrigin } from './hostOrigin'
import {
  EARTH_PROTOCOL_VERSION,
  asHostMessage,
  type EarthConfig,
  type EarthTick,
  type GuestToHost,
  type Imagery,
} from './protocol'
import { applyView } from './view'

declare const Cesium: typeof CesiumNS

const hostOrigin = window.parent !== window ? resolveHostOrigin(parentOriginCandidates()) : null

if (!hostOrigin) {
  // Opened directly, or embedded by a page we don't serve: draw nothing, and
  // say why on the page (there is no host to tell).
  document.getElementById('status')!.textContent =
    'This page is a Portal/NetGL guest for Bldrs Share and only runs embedded there.'
} else {
  run(hostOrigin)
}

function run(origin: string): void {
  const transport = parentTransport({ hostOrigins: [origin] })
  const post = (msg: GuestToHost): void => transport.post(msg)
  const reportError = (err: unknown): void => {
    post({ type: 'earth:error', message: err instanceof Error ? err.message : String(err) })
  }

  let widget: CesiumNS.CesiumWidget | null = null
  let imagery: Imagery = 'osm'

  const imageryProvider = (kind: Imagery): Promise<CesiumNS.ImageryProvider> =>
    kind === 'osm' ?
      Promise.resolve(new Cesium.OpenStreetMapImageryProvider({ url: 'https://tile.openstreetmap.org/' })) :
      // Bundled with Cesium: offline, no token.
      Cesium.TileMapServiceImageryProvider.fromUrl(Cesium.buildModuleUrl('Assets/Textures/NaturalEarthII'))

  const setImagery = (kind: Imagery): void => {
    if (!widget) return
    imagery = kind
    const layers = widget.imageryLayers
    layers.removeAll()
    layers.add(Cesium.ImageryLayer.fromProviderAsync(imageryProvider(kind), {}))
    post({ type: 'earth:credits', credits: creditsFor(kind) })
  }

  const onConfig = (config: EarthConfig): void => {
    if (!widget) return
    if (config.imagery && config.imagery !== imagery) setImagery(config.imagery)
    if (typeof config.atmosphere === 'boolean' && widget.scene.skyAtmosphere) {
      widget.scene.skyAtmosphere.show = config.atmosphere
    }
  }

  const onTick = (tick: EarthTick): void => {
    const w = widget
    if (!w) return
    // Render at the host's drawing-buffer size, so the replay maps 1:1.
    const canvas = w.canvas
    if (canvas.width !== tick.width || canvas.height !== tick.height) {
      canvas.style.width = `${tick.width / devicePixelRatio}px`
      canvas.style.height = `${tick.height / devicePixelRatio}px`
    }
    try {
      applyView(w.scene.camera as unknown as Parameters<typeof applyView>[0], tick.view,
        tick.width / Math.max(1, tick.height))
      if (tick.time) w.clock.currentTime = Cesium.JulianDate.fromIso8601(tick.time)
      w.resize()
      w.render() // → scene.postRender → the shim's frame-end
    } catch (err) {
      reportError(err)
    }
    post({
      type: 'earth:rendered',
      seq: tick.seq,
      width: w.canvas.width,
      height: w.canvas.height,
      tilesLoaded: w.scene.globe.tilesLoaded,
    })
  }

  const guest = makeNetGLCesiumGuest({
    transport,
    // Composited over the host's scene with premultiplied blending, so the
    // context needs alpha (portal-netgl: earth mode).
    webgl: { alpha: true },
    onMessage: (raw) => {
      const msg = asHostMessage(raw)
      if (msg?.type === 'earth:tick') onTick(msg)
      else if (msg?.type === 'earth:config') onConfig(msg)
    },
  })

  try {
    widget = new Cesium.CesiumWidget(document.getElementById('cesium')!, {
      contextOptions: guest.contextOptions as unknown as CesiumNS.ContextOptions,
      baseLayer: false,
      creditContainer: document.getElementById('credits')!,
      useDefaultRenderLoop: false,
      showRenderLoopErrors: false,
      skyBox: false,
      msaaSamples: 1,
    })
    const scene = widget.scene
    // Everything but the Earth and its atmosphere is the host's job
    // (portal-netgl DESIGN.md, "Coupling two renderers").
    scene.backgroundColor = new Cesium.Color(0, 0, 0, 0)
    if (scene.sun) scene.sun.show = false
    if (scene.moon) scene.moon.show = false
    scene.screenSpaceCameraController.enableInputs = false
    // These wait for a still camera; the host's camera is never Cesium's.
    scene.globe.preloadSiblings = false
    scene.renderError.addEventListener((_scene: unknown, err: unknown) => reportError(err))
    guest.attach(scene)
    setImagery(imagery)
    post({ type: 'earth:ready', version: EARTH_PROTOCOL_VERSION, cesiumVersion: (Cesium as unknown as { VERSION?: string }).VERSION ?? 'unknown' })
  } catch (err) {
    reportError(err)
  }
}

// The smoke host (smoke.html): embeds the guest as Share will, over
// portal-netgl, and exposes what it saw on `window.smoke` for a browser test.

import { iframeTransport, makeNetGLHostReceiver } from '@pablo-mayrgundter/portal-netgl/core'
import type { EarthCredit, EarthTick } from './protocol'

const WGS84_A = 6378137
const E2 = 0.00669437999014

const ecef = (latDeg: number, lonDeg: number, h: number): [number, number, number] => {
  const lat = (latDeg * Math.PI) / 180
  const lon = (lonDeg * Math.PI) / 180
  const n = WGS84_A / Math.sqrt(1 - E2 * Math.sin(lat) ** 2)
  return [(n + h) * Math.cos(lat) * Math.cos(lon), (n + h) * Math.cos(lat) * Math.sin(lon), (n * (1 - E2) + h) * Math.sin(lat)]
}

const smoke = {
  ready: null as null | { version: number; cesiumVersion: string },
  credits: [] as EarthCredit[],
  rendered: 0,
  tilesLoaded: false,
  errors: [] as string[],
  /** RGBA at the canvas centre after the latest drain. */
  centre: [0, 0, 0, 0] as number[],
}
;(window as unknown as { smoke: typeof smoke }).smoke = smoke

const canvas = document.getElementById('host') as HTMLCanvasElement
const gl = canvas.getContext('webgl2', { alpha: true, depth: true, stencil: true, premultipliedAlpha: true, preserveDrawingBuffer: true })!
const iframe = document.getElementById('guest') as HTMLIFrameElement

let seq = 0
let inFlight = false
const receiver = makeNetGLHostReceiver({
  gl,
  transport: iframeTransport(iframe, { origin: location.origin }),
  replay: { screen: { clear: 'pass', blend: 'premultiplied-over' } },
  onControl: (msg) => {
    const m = msg as { type?: string } & Record<string, unknown>
    if (m.type === 'earth:ready') {
      smoke.ready = { version: m.version as number, cesiumVersion: m.cesiumVersion as string }
      receiver.post({ type: 'earth:config', imagery: 'naturalEarth' })
    } else if (m.type === 'earth:credits') {
      smoke.credits = m.credits as EarthCredit[]
    } else if (m.type === 'earth:rendered') {
      smoke.rendered += 1
      smoke.tilesLoaded = m.tilesLoaded as boolean
      inFlight = false
    } else if (m.type === 'earth:error') {
      smoke.errors.push(m.message as string)
    }
  },
  onError: (err) => smoke.errors.push(String(err)),
})

// 2,000 km above the site, looking at the Earth's centre, north up.
const position = ecef(46.9, 8.25, 2e6)
const len = Math.hypot(...position)
const direction = position.map((v) => -v / len) as [number, number, number]
const up: [number, number, number] = [0, 0, 1]

const frame = (): void => {
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.viewport(0, 0, canvas.width, canvas.height)
  gl.clearColor(0.13, 0.13, 0.2, 1)
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT)
  if (receiver.hasFrame) receiver.drain()
  const px = new Uint8Array(4)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.readPixels(canvas.width / 2, canvas.height / 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
  smoke.centre = Array.from(px)
  if (smoke.ready && !inFlight) {
    inFlight = true
    seq += 1
    const tick: EarthTick = { type: 'earth:tick', seq, width: canvas.width, height: canvas.height, view: { position, direction, up, fovy: 0.8 } }
    receiver.post(tick)
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

// The messages between a host (Bldrs Share's Earth layer, Share#2403) and
// this guest, on top of NetGL's own call / frame-end / ready traffic.
//
// The host owns the camera and the frame: Cesium's render loop and inputs are
// off, and the guest renders exactly one frame per `earth:tick`, from the
// host's camera, already in Cesium's frame (ECEF metres). The host composes
// that frame with its own scene (Share: design/tracks/apps-t301/earth.md).
//
// Versioned: a host checks `earth:ready.version` and refuses a guest it
// doesn't speak. Bump on any change a peer would misread.

export const EARTH_PROTOCOL_VERSION = 1

/** Which imagery to draw; the host picks it from the user's tier (Share#2403). */
export type Imagery = 'osm' | 'naturalEarth'

/** Host → guest, once, before the first tick. All fields optional. */
export type EarthConfig = {
  type: 'earth:config'
  /** Default 'osm'. 'naturalEarth' is bundled with Cesium: offline, low-res. */
  imagery?: Imagery
  /** Draw the sky atmosphere over the host's background. Default true. */
  atmosphere?: boolean
}

/** The host camera in Cesium's frame. */
export type EarthView = {
  /** ECEF metres. */
  position: [number, number, number]
  /** Unit vectors in ECEF. */
  direction: [number, number, number]
  up: [number, number, number]
  /** Vertical field of view, radians. */
  fovy: number
  /** Near and far planes, metres, when the host wants Cesium's to follow its own. */
  near?: number
  far?: number
}

/** Host → guest, once per host frame that needs the Earth. */
export type EarthTick = {
  type: 'earth:tick'
  seq: number
  view: EarthView
  /** The host canvas's drawing-buffer size, so the guest renders at it. */
  width: number
  height: number
  /** Sun position: an ISO 8601 instant. Absent: now. */
  time?: string
}

/** Guest → host, once its Cesium context exists. */
export type EarthReady = {
  type: 'earth:ready'
  version: number
  cesiumVersion: string
}

/** Guest → host, after the frame for `seq` has been posted. */
export type EarthRendered = {
  type: 'earth:rendered'
  seq: number
  width: number
  height: number
  /**
   * Whether every tile the view needs has arrived. A host that paints on
   * demand keeps ticking while this is false, and stops once it is true.
   */
  tilesLoaded: boolean
}

/** One data credit the host must show (OSM, Cesium ion, Google require it). */
export type EarthCredit = { text: string; url?: string }

/** Guest → host, whenever the credits for the current imagery change. */
export type EarthCredits = { type: 'earth:credits'; credits: EarthCredit[] }

/** Guest → host: an error the host should surface (and may turn Earth off for). */
export type EarthError = { type: 'earth:error'; message: string }

export type HostToGuest = EarthConfig | EarthTick
export type GuestToHost = EarthReady | EarthRendered | EarthCredits | EarthError

/**
 * @return the message as a host-to-guest message, or null when it isn't one.
 *   The guest checks shape as well as type: a message passed the origin check,
 *   but a bad view would put NaNs into Cesium's camera.
 */
export const asHostMessage = (msg: unknown): HostToGuest | null => {
  if (!msg || typeof msg !== 'object') return null
  const m = msg as { type?: unknown }
  if (m.type === 'earth:config') return msg as EarthConfig
  if (m.type !== 'earth:tick') return null
  const t = msg as Partial<EarthTick>
  const finite = (n: unknown): boolean => typeof n === 'number' && Number.isFinite(n)
  const vec3 = (v: unknown): boolean => Array.isArray(v) && v.length === 3 && v.every(finite)
  const v = t.view as Partial<EarthView> | undefined
  if (!finite(t.seq) || !finite(t.width) || !finite(t.height) || !v) return null
  if (!vec3(v.position) || !vec3(v.direction) || !vec3(v.up) || !finite(v.fovy)) return null
  return msg as EarthTick
}

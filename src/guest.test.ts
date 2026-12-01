import { describe, expect, it } from 'vitest'
import { creditsFor } from './credits'
import { resolveHostOrigin } from './hostOrigin'
import { asHostMessage, type EarthTick } from './protocol'
import { applyView, cesiumFov, type CameraLike } from './view'

const tick = (over: Partial<EarthTick> = {}): EarthTick => ({
  type: 'earth:tick',
  seq: 1,
  width: 800,
  height: 600,
  view: { position: [4320631, 626461, 4634175], direction: [0, 0, -1], up: [0, 1, 0], fovy: 0.8 },
  ...over,
})

describe('resolveHostOrigin', () => {
  it('accepts Share, its deploy previews and local dev, exactly', () => {
    expect(resolveHostOrigin(['https://bldrs.ai'])).toBe('https://bldrs.ai')
    expect(resolveHostOrigin(['https://deploy-preview-2415--bldrs-share-prod.netlify.app']))
      .toBe('https://deploy-preview-2415--bldrs-share-prod.netlify.app')
    expect(resolveHostOrigin(['http://localhost:8080'])).toBe('http://localhost:8080')
  })

  it('refuses look-alikes and strangers', () => {
    expect(resolveHostOrigin(['https://bldrs.ai.evil.example'])).toBeNull()
    expect(resolveHostOrigin(['https://deploy-preview-1--bldrs-share.netlify.app.evil.example'])).toBeNull()
    expect(resolveHostOrigin(['https://deploy-preview-x--bldrs-share.netlify.app'])).toBeNull()
    expect(resolveHostOrigin(['http://bldrs.ai'])).toBeNull()
    expect(resolveHostOrigin([null, undefined, ''])).toBeNull()
  })

  it('takes the first allowed candidate (ancestorOrigins before referrer)', () => {
    expect(resolveHostOrigin(['https://other.example', 'https://www.bldrs.ai'])).toBe('https://www.bldrs.ai')
  })
})

describe('asHostMessage', () => {
  it('passes a well-formed tick and config', () => {
    expect(asHostMessage(tick())?.type).toBe('earth:tick')
    expect(asHostMessage({ type: 'earth:config', imagery: 'osm' })?.type).toBe('earth:config')
  })

  it('refuses a tick that would put NaN into Cesium\'s camera', () => {
    expect(asHostMessage(tick({ view: { position: [1, 2, NaN], direction: [0, 0, -1], up: [0, 1, 0], fovy: 1 } }))).toBeNull()
    expect(asHostMessage(tick({ view: { position: [1, 2], direction: [0, 0, -1], up: [0, 1, 0], fovy: 1 } as never }))).toBeNull()
    expect(asHostMessage({ ...tick(), seq: 'one' })).toBeNull()
    expect(asHostMessage({ type: 'netgl:call' })).toBeNull()
    expect(asHostMessage(null)).toBeNull()
  })
})

describe('applyView', () => {
  const camera = (): CameraLike => ({
    position: { x: 0, y: 0, z: 0 },
    direction: { x: 0, y: 0, z: 0 },
    up: { x: 0, y: 0, z: 0 },
    right: { x: 0, y: 0, z: 0 },
    frustum: { near: 1, far: 1e8 },
  })

  it('sets position, direction, up and right directly, as an orthonormal right-handed frame', () => {
    const c = camera()
    // A slightly non-orthogonal up, as rounding delivers it.
    applyView(c, tick({ view: { position: [1, 2, 3], direction: [0, 0, -2], up: [0, 1, 0.01], fovy: 0.8 } }).view, 1)
    expect(c.position).toEqual({ x: 1, y: 2, z: 3 })
    expect(c.direction).toEqual({ x: 0, y: 0, z: -1 })
    // right = direction × up: looking down -Z with +Y up, right is +X.
    expect(c.right.x).toBeCloseTo(1, 12)
    const dot = (a: CameraLike['up'], b: CameraLike['up']) => a.x * b.x + a.y * b.y + a.z * b.z
    expect(dot(c.up, c.direction)).toBeCloseTo(0, 12)
    expect(dot(c.up, c.up)).toBeCloseTo(1, 12)
    expect(c.up.y).toBeCloseTo(1, 4)
  })

  it('converts the vertical fov to Cesium\'s larger-dimension fov and takes the planes', () => {
    const c = camera()
    applyView(c, { ...tick().view, near: 0.5, far: 2e7 }, 2)
    expect(c.frustum.fov).toBeCloseTo(cesiumFov(0.8, 2), 12)
    expect(c.frustum.fov).toBeGreaterThan(0.8)
    expect(c.frustum.near).toBe(0.5)
    expect(c.frustum.far).toBe(2e7)
    expect(cesiumFov(0.8, 0.5)).toBe(0.8)
  })
})

describe('creditsFor', () => {
  it('credits OpenStreetMap as its tile policy asks, and Cesium', () => {
    const credits = creditsFor('osm')
    expect(credits[0]).toEqual({ text: '© OpenStreetMap contributors', url: 'https://www.openstreetmap.org/copyright' })
    expect(credits.at(-1)?.text).toBe('CesiumJS')
  })
})

// Putting the host's camera on Cesium's.
//
// Set position, direction, up and right directly. Cesium's `camera.setView`
// round-trips direction and up through heading, pitch and roll, and near
// pitch -90° (looking straight down at a site, the Earth layer's commonest
// view) that turned the camera ~5° and slid the guest's frame against the
// host's (portal-netgl DESIGN.md, "Lessons from celestiary's Cesium layers").
//
// Structural types, so this is testable without Cesium: the guest passes
// Cesium's real camera and `Cartesian3` (main.ts).

import type { EarthView } from './protocol'

export type Vec3Like = { x: number; y: number; z: number }

export type CameraLike = {
  position: Vec3Like
  direction: Vec3Like
  up: Vec3Like
  right: Vec3Like
  frustum: { fov?: number; near?: number; far?: number }
}

const set = (out: Vec3Like, [x, y, z]: readonly number[]): void => {
  out.x = x
  out.y = y
  out.z = z
}

const cross = (a: readonly number[], b: readonly number[]): [number, number, number] => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

const normalize = (v: [number, number, number]): [number, number, number] => {
  const len = Math.hypot(v[0], v[1], v[2])
  return len > 0 ? [v[0] / len, v[1] / len, v[2] / len] : v
}

/**
 * Cesium's `PerspectiveFrustum.fov` is the angle across the LARGER canvas
 * dimension; the host sends a vertical one, as three.js keeps it.
 *
 * @param fovy vertical field of view, radians
 * @param aspect width / height
 * @return Cesium's fov, radians
 */
export const cesiumFov = (fovy: number, aspect: number): number =>
  aspect > 1 ? 2 * Math.atan(Math.tan(fovy / 2) * aspect) : fovy

/**
 * @param camera Cesium's camera (or a stand-in)
 * @param view the host's camera, ECEF
 * @param aspect the canvas's width / height
 */
export const applyView = (camera: CameraLike, view: EarthView, aspect: number): void => {
  const direction = normalize([...view.direction] as [number, number, number])
  // Re-orthogonalise up against direction: the host's are orthogonal in
  // float64 but arrive rounded, and Cesium expects an orthonormal frame.
  const right = normalize(cross(direction, view.up))
  const up = cross(right, direction)
  set(camera.position, view.position)
  set(camera.direction, direction)
  set(camera.up, up)
  set(camera.right, right)
  camera.frustum.fov = cesiumFov(view.fovy, aspect)
  if (typeof view.near === 'number' && view.near > 0) camera.frustum.near = view.near
  if (typeof view.far === 'number' && view.far > (camera.frustum.near ?? 0)) camera.frustum.far = view.far
}

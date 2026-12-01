// The data credits the host must show for each imagery source. The guest's own
// credit display is hidden (it would draw inside the host's canvas, under the
// host's UI), so it sends these to the host, which shows them in the Earth
// app's panel (Share#2404).
//
// From a table rather than scraped from Cesium's CreditDisplay: the sources
// are ours to choose, and their terms say what to show. Cesium ion and Google
// Photorealistic 3D Tiles add their own when those tiers land (Share#2403).

import type { EarthCredit, Imagery } from './protocol'

const CREDITS: Record<Imagery, EarthCredit[]> = {
  // OSMF tile policy: "© OpenStreetMap contributors", linked to the copyright page.
  osm: [{ text: '© OpenStreetMap contributors', url: 'https://www.openstreetmap.org/copyright' }],
  // Bundled with Cesium; Natural Earth is public domain, credited as asked.
  naturalEarth: [{ text: 'Natural Earth II', url: 'https://www.naturalearthdata.com/' }],
}

/** Cesium's own, shown with every source. */
const CESIUM_CREDIT: EarthCredit = { text: 'CesiumJS', url: 'https://cesium.com/platform/cesiumjs/' }

/**
 * @param imagery
 * @return the credits to show, Cesium's last
 */
export const creditsFor = (imagery: Imagery): EarthCredit[] => [...CREDITS[imagery], CESIUM_CREDIT]

// Which pages may embed this guest. The guest's GL calls run in the host's
// context, and the host drives the camera, so the guest answers only hosts it
// knows (portal-netgl README, "Cross-origin iframes"). The lists are constants
// here, never read from a URL parameter.
//
// Mirrors Share's own rule (Share netlify/functions/_lib/shareOrigin.js):
// bldrs.ai, its deploy previews, and local dev.

/** Exact origins. */
export const HOST_ORIGINS: readonly string[] = [
  'https://bldrs.ai',
  'https://www.bldrs.ai',
  'http://localhost:8080',
  'http://localhost:8888',
  // This repo's own smoke host, in dev.
  'http://localhost:5191',
]

/**
 * Share's deploy previews, one origin per PR. Anchored, so a look-alike host
 * (deploy-preview-1--bldrs-share.netlify.app.evil.example) doesn't match.
 */
export const HOST_ORIGIN_PATTERNS: readonly RegExp[] = [
  /^https:\/\/deploy-preview-\d+--bldrs-share(-prod)?\.netlify\.app$/,
]

/**
 * The embedding page's origin, when it is one we serve.
 *
 * @param candidates what the browser says the parent is: `location.ancestorOrigins[0]`
 *   (Chromium, Safari) first, then `document.referrer`'s origin (Firefox)
 * @return the first allowed candidate, exactly, or null
 */
export const resolveHostOrigin = (candidates: readonly (string | null | undefined)[]): string | null => {
  for (const c of candidates) {
    if (typeof c !== 'string' || c === '') continue
    if (HOST_ORIGINS.includes(c) || HOST_ORIGIN_PATTERNS.some((re) => re.test(c))) return c
  }
  return null
}

/**
 * @return the browser's view of the parent's origin, best first
 */
export const parentOriginCandidates = (): string[] => {
  const out: string[] = []
  const ancestors = (location as Location & { ancestorOrigins?: DOMStringList }).ancestorOrigins
  if (ancestors && ancestors.length > 0) out.push(ancestors[0])
  if (document.referrer) {
    try {
      out.push(new URL(document.referrer).origin)
    } catch {
      // Not a URL: no candidate.
    }
  }
  return out
}

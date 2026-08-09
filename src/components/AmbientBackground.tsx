/**
 * Fixed, full-viewport ambient background — three softly blurred gradient
 * blobs drifting slowly behind the app chrome. Mounted once at the App root
 * so it persists across route changes (no restart flicker on navigation)
 * and shows through everywhere the UI doesn't paint an opaque surface.
 *
 * Pure CSS animation (no framer-motion) — cheap, and reduced-motion is
 * handled by the existing `@media (prefers-reduced-motion: reduce)` block
 * in index.css, consistent with `.auth-hero-photo` / `.skeleton-pulse`.
 */
export default function AmbientBackground() {
  return (
    <div className="ambient-bg" aria-hidden="true">
      <div className="ambient-blob ambient-blob-maroon" />
      <div className="ambient-blob ambient-blob-gold" />
      <div className="ambient-blob ambient-blob-navy" />
    </div>
  )
}

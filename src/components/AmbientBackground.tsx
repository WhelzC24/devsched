/**
 * The ruled canvas that sits behind every screen — a fine grid echoing the
 * calendar grid in the DevSched mark and the ruled stock a class schedule is
 * printed on. Mounted once at the App root so it persists across route
 * changes, and drawn entirely in CSS (see `.ambient-bg` in src/index.scss).
 *
 * This replaces the three blurred gradient blobs that used to drift here.
 * They were decorative rather than descriptive, and because each carried an
 * infinite animation the browser kept three 30–44vw blurred compositor layers
 * resident for the whole session — a real cost on the mid-range Android phones
 * this app is used on, paid for atmosphere that said nothing about scheduling.
 * A static ruled grid costs one paint, needs no reduced-motion exception, and
 * actually means something.
 */
export default function AmbientBackground() {
  return <div className="ambient-bg" aria-hidden="true" />
}

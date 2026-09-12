import type { CSSProperties } from 'react'
import type { Variants } from 'framer-motion'

export const authCardStyle: CSSProperties = { borderColor: 'var(--color-border-cream)', backgroundColor: 'var(--color-surface)', padding: '2rem' }
export const fieldLabelStyle: CSSProperties = { fontSize: '0.6875rem', letterSpacing: '0.05em', color: 'var(--color-deep-400)' }
export const authCardFlipVariants: Variants = { enter: (direction: 1 | -1) => ({ opacity: 0, rotateY: direction * 90 }), active: { opacity: 1, rotateY: 0 }, exit: (direction: 1 | -1) => ({ opacity: 0, rotateY: direction * -90 }) }
export const reducedMotionCardVariants: Variants = { enter: { opacity: 0 }, active: { opacity: 1 }, exit: { opacity: 0 } }

export const authPageStyles = `
@keyframes authFadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
.auth-form-card { animation: authFadeIn 0.4s cubic-bezier(0.2, 0, 0, 1) forwards; opacity: 0; }
.auth-layout { height: 100vh; height: 100dvh; }
.auth-mode-card { height: clamp(28rem, calc(100vh - 6rem), 44rem); height: clamp(28rem, calc(100dvh - 6rem), 44rem); overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; scrollbar-gutter: stable; scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--color-deep-400) 44%, transparent) transparent; }
.auth-mode-card:hover, .auth-mode-card:focus-visible { scrollbar-color: color-mix(in srgb, var(--color-deep-400) 72%, transparent) transparent; }
.auth-mode-card::-webkit-scrollbar { width: 7px; }
.auth-mode-card::-webkit-scrollbar-track, .auth-mode-card::-webkit-scrollbar-corner { background: transparent; }
.auth-mode-card::-webkit-scrollbar-thumb { min-height: 2.5rem; border: 1px solid transparent; border-radius: 9999px; background: color-mix(in srgb, var(--color-deep-400) 44%, transparent); background-clip: content-box; transition: background-color .15s ease; }
.auth-mode-card:hover::-webkit-scrollbar-thumb, .auth-mode-card:focus-visible::-webkit-scrollbar-thumb { background-color: color-mix(in srgb, var(--color-deep-400) 72%, transparent); }
.auth-mode-card::-webkit-scrollbar-button { display: none; }
.auth-mode-card:focus-visible { outline: 2px solid var(--color-accent); outline-offset: 3px; }
@media (max-width: 991.98px) { .auth-mode-card { height: clamp(24rem, calc(100vh - 10rem), 44rem); height: clamp(24rem, calc(100dvh - 10rem), 44rem); } }
.auth-demo-card { appearance: none; color: inherit; font: inherit; transition: border-color .15s ease; }
.auth-demo-hint { opacity: 0; transition: opacity .15s ease; }
.auth-demo-card:hover .auth-demo-hint, .auth-demo-card:focus-visible .auth-demo-hint { opacity: 1; }
@media (hover: hover) and (pointer: fine) { .auth-demo-card:hover { border-color: var(--color-accent) !important; } }
.auth-demo-card:focus-visible { border-color: var(--color-accent) !important; }
.auth-eye-toggle:hover { color: var(--color-deep-200); }
`

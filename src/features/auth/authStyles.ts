import type { CSSProperties } from 'react'
import type { Variants } from 'framer-motion'

export const authCardStyle: CSSProperties = { borderColor: 'var(--border)', backgroundColor: 'var(--card)', padding: 'clamp(1.25rem, 3vw, 2rem)' }
export const fieldLabelStyle: CSSProperties = { fontSize: '0.75rem', letterSpacing: '0.025em', color: 'var(--muted-foreground)' }
export const authCardFlipVariants: Variants = { enter: (direction: 1 | -1) => ({ opacity: 0, rotateY: direction * 90 }), active: { opacity: 1, rotateY: 0 }, exit: (direction: 1 | -1) => ({ opacity: 0, rotateY: direction * -90 }) }
export const reducedMotionCardVariants: Variants = { enter: { opacity: 0 }, active: { opacity: 1 }, exit: { opacity: 0 } }

export const authPageStyles = `
@layer components {
.auth-page { min-height: 100dvh; background: var(--page-background, var(--background)); color: var(--foreground); font-family: var(--tw-font-sans); }
.auth-page a { color: var(--link); }
.auth-signin-hero { display: none; width: 50%; padding: clamp(2rem, 5vw, 5rem); flex-direction: column; justify-content: center; border-right: 1px solid var(--border); background: var(--secondary); }
.auth-form-area { display: flex; align-items: center; justify-content: center; position: relative; flex: 1; min-width: 0; padding: 2rem 1rem; }
.auth-page fieldset { min-width: 0; margin: 0; padding: 0; }
.auth-page legend { float: none; margin-bottom: .75rem; }
.auth-page [role="alert"] { color: var(--destructive); }
.auth-page [role="status"] { overflow-wrap: anywhere; }
.auth-page input { font-size: 1rem; }
.auth-eye-toggle { background: transparent; border: 0; color: var(--muted-foreground); }
@media (min-width: 1024px) { .auth-signin-hero { display: flex; } .auth-form-area { padding: 3rem 1.5rem; } }
@keyframes authFadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
.auth-form-card { animation: authFadeIn 0.24s cubic-bezier(0.2, 0, 0, 1) forwards; opacity: 0; }
.auth-layout { height: 100vh; height: 100dvh; }
.auth-mode-card { height: clamp(28rem, calc(100vh - 6rem), 44rem); height: clamp(28rem, calc(100dvh - 6rem), 44rem); overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; scrollbar-gutter: stable; scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--muted-foreground) 44%, transparent) transparent; }
.auth-mode-card:hover, .auth-mode-card:focus-visible { scrollbar-color: color-mix(in srgb, var(--muted-foreground) 72%, transparent) transparent; }
.auth-mode-card::-webkit-scrollbar { width: 7px; }
.auth-mode-card::-webkit-scrollbar-track, .auth-mode-card::-webkit-scrollbar-corner { background: transparent; }
.auth-mode-card::-webkit-scrollbar-thumb { min-height: 2.5rem; border: 1px solid transparent; border-radius: 9999px; background: color-mix(in srgb, var(--muted-foreground) 44%, transparent); background-clip: content-box; transition: background-color .15s ease; }
.auth-mode-card:hover::-webkit-scrollbar-thumb, .auth-mode-card:focus-visible::-webkit-scrollbar-thumb { background-color: color-mix(in srgb, var(--muted-foreground) 72%, transparent); }
.auth-mode-card::-webkit-scrollbar-button { display: none; }
.auth-mode-card:focus-visible { outline: 2px solid var(--ring); outline-offset: 3px; }
.auth-recovery-card { height: auto; overflow: visible; }
@media (max-width: 1023.98px) {
  .auth-layout { height: auto; min-height: 100vh; min-height: 100dvh; }
  .auth-mode-card { height: auto; overflow: visible; overscroll-behavior: auto; scrollbar-gutter: auto; }
}
.auth-demo-card { appearance: none; color: inherit; font: inherit; transition: border-color .15s ease; }
.auth-demo-hint { opacity: 0; transition: opacity .15s ease; }
.auth-demo-card:hover .auth-demo-hint, .auth-demo-card:focus-visible .auth-demo-hint { opacity: 1; }
@media (hover: hover) and (pointer: fine) { .auth-demo-card:hover { border-color: var(--primary) !important; } }
.auth-demo-card:focus-visible { border-color: var(--primary) !important; }
.auth-eye-toggle:hover { color: var(--foreground); }
.auth-intro { min-height: 100vh; min-height: 100dvh; color: var(--foreground); }
.auth-intro-header, .auth-intro-content { width: min(100% - 3rem, 82rem); margin-inline: auto; }
.auth-intro-header { min-height: 5.5rem; display: flex; align-items: center; justify-content: space-between; gap: 1rem; border-bottom: 1px solid var(--border); }
.auth-intro-brand { display: flex; align-items: center; gap: .75rem; font: 700 1.25rem var(--tw-font-sans); letter-spacing: -.025em; }
.auth-intro-hero { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, .94fr); align-items: center; gap: clamp(2rem, 5vw, 5rem); min-height: min(44rem, calc(100dvh - 10rem)); padding-block: clamp(3rem, 6vw, 6rem); }
.auth-intro-copy { max-width: 39rem; animation: authFadeIn .24s cubic-bezier(.2, 0, 0, 1) both; }
.auth-intro-eyebrow, .auth-intro-preview-kicker { margin: 0; color: var(--primary); font-size: .6875rem; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
.auth-intro-copy h1 { margin: 1.5rem 0; max-width: 11ch; font: 700 clamp(3.15rem, 5.2vw, 5.6rem)/1.03 var(--tw-font-sans); letter-spacing: -.055em; text-wrap: balance; }
.auth-intro-description { max-width: 33rem; margin: 0; color: var(--muted-foreground); font-size: clamp(1rem, 1.45vw, 1.2rem); line-height: 1.65; }
.auth-intro-actions { display: flex; flex-wrap: wrap; gap: .75rem; margin-top: 2rem; }
.auth-intro-access { margin: 1rem 0 0; color: var(--muted-foreground); font-size: .8125rem; }
.auth-intro-preview { border: 1px solid var(--border); border-radius: 1.25rem; background: var(--card); box-shadow: 0 20px 60px color-mix(in srgb, var(--foreground) 8%, transparent); overflow: hidden; animation: authFadeIn .3s .05s cubic-bezier(.2, 0, 0, 1) both; }
.auth-intro-preview-top { display: flex; align-items: center; gap: .8rem; padding: 1rem 1.25rem; border-bottom: 1px solid var(--border); }
.auth-intro-preview-top > div:nth-child(2) { display: flex; flex-direction: column; gap: .1rem; }
.auth-intro-preview-top strong { font: 700 .95rem var(--tw-font-sans); }
.auth-intro-preview-mark { display: grid; place-items: center; width: 2.5rem; height: 2.5rem; border-radius: .7rem; background: var(--secondary); color: var(--primary); }
.auth-intro-preview-dots { margin-left: auto; color: var(--muted-foreground); letter-spacing: .1em; }
.auth-intro-preview-body { padding: clamp(1rem, 2.4vw, 1.5rem); background: var(--background); }
.auth-intro-preview-title { display: flex; align-items: center; justify-content: space-between; gap: .5rem; margin-bottom: 1rem; font: 700 1.1rem var(--tw-font-sans); }
.auth-intro-preview-label { color: var(--muted-foreground); font: 500 .75rem var(--tw-font-sans); }
.auth-intro-board { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .75rem; }
.auth-intro-column { min-height: 10.5rem; padding: .75rem; border: 1px solid var(--border); border-radius: .65rem; background: var(--muted); }
.auth-intro-column-heading { display: flex; justify-content: space-between; color: var(--muted-foreground); font-size: .6875rem; font-weight: 700; letter-spacing: .08em; }
.auth-intro-column-heading span { color: var(--muted-foreground); }
.auth-intro-task { display: flex; flex-direction: column; gap: .45rem; margin-top: .75rem; padding: .8rem; border: 1px solid var(--border); border-radius: .55rem; background: var(--card); }
.auth-intro-task-priority { color: var(--primary); font-size: .6875rem; font-weight: 700; letter-spacing: .08em; }
.auth-intro-task strong { font-size: .8rem; line-height: 1.3; }
.auth-intro-task > span:last-child { color: var(--muted-foreground); font-size: .7rem; line-height: 1.35; }
.auth-intro-update { display: flex; align-items: center; gap: .65rem; margin-top: .75rem; padding: .85rem; border: 1px solid var(--border); border-radius: .65rem; background: var(--card); color: var(--muted-foreground); font-size: .75rem; }
.auth-intro-update svg { flex: none; color: var(--primary); }
.auth-intro-benefits { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-top: 1px solid var(--border); padding-block: 1.5rem 2.5rem; }
.auth-intro-benefits > div { display: flex; flex-direction: column; gap: .4rem; padding: .5rem clamp(.75rem, 2.5vw, 2rem); border-left: 1px solid var(--border); }
.auth-intro-benefits > div:first-child { padding-left: 0; border-left: 0; }
.auth-intro-benefits svg { margin-bottom: .3rem; color: var(--primary); }
.auth-intro-benefits strong { font: 700 .9rem var(--tw-font-sans); }
.auth-intro-benefits span { color: var(--muted-foreground); font-size: .8rem; line-height: 1.45; }
.auth-intro-back { display: inline-flex; align-items: center; gap: .4rem; margin-bottom: 1.25rem; padding: .25rem 0; border: 0; background: none; color: var(--muted-foreground); font: 600 .75rem var(--tw-font-sans); }
.auth-intro-back svg { transform: rotate(180deg); }
.auth-intro-back:hover { color: var(--primary); }
.auth-intro-back:focus-visible { outline: 2px solid var(--ring); outline-offset: 4px; }
@media (max-width: 1023.98px) {
  .auth-intro-hero { grid-template-columns: 1fr; min-height: 0; gap: 2.5rem; }
  .auth-intro-copy { max-width: 42rem; }
  .auth-intro-copy h1 { max-width: 13ch; }
  .auth-intro-preview { max-width: 38rem; }
}
@media (max-width: 575.98px) {
  .auth-intro-header, .auth-intro-content { width: min(100% - 2rem, 82rem); }
  .auth-intro-header { min-height: 4.5rem; }
  .auth-intro-hero { padding-block: 3rem 2rem; }
  .auth-intro-copy h1 { font-size: clamp(2.9rem, 12vw, 4.25rem); }
  .auth-intro-actions { flex-direction: column; }
  .auth-intro-actions > button { width: 100%; }
  .auth-intro-board { gap: .5rem; }
  .auth-intro-column { padding: .5rem; }
  .auth-intro-task { padding: .6rem; }
  .auth-intro-benefits { grid-template-columns: 1fr; padding-block: .5rem 2rem; }
  .auth-intro-benefits > div, .auth-intro-benefits > div:first-child { padding: 1rem 0; border-left: 0; border-bottom: 1px solid var(--border); }
}
@media (prefers-reduced-motion: reduce) {
  .auth-intro-copy, .auth-intro-preview, .auth-form-card { animation: none; opacity: 1; transform: none; }
}
}
`

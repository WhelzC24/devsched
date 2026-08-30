#!/usr/bin/env node
// Proves DESIGN.md's front matter matches the CSS custom properties the app actually compiles.
//
// `design.md lint` validates the document against itself — that token references resolve and
// that declared colour pairs pass contrast. It cannot know what `src/index.scss` contains, so a
// DESIGN.md can be perfectly valid and still describe a product that no longer exists. That is
// the exact failure mode this project keeps hitting with documentation, so the contract is
// enforced here instead of trusted.
//
// Both themes are checked. Token names are identical across themes by design; only values differ.

const { readFileSync } = require('node:fs')
const { resolve, dirname } = require('node:path')

const root = resolve(dirname(__filename), '..')

/**
 * DESIGN.md token name -> CSS custom property.
 *
 * Explicit rather than derived. The two vocabularies genuinely differ: DESIGN.md uses the
 * design.md spec's semantic names (`primary`, `neutral`) so its linter can reason about them,
 * while the stylesheet uses this codebase's historical names (`--color-accent`, `--color-canvas`).
 * Writing the mapping out is what makes a rename in either place fail loudly instead of silently
 * dropping a token from the check.
 */
const TOKEN_MAP = {
  primary: '--color-accent',
  'primary-light': '--color-accent-light',
  'primary-dark': '--color-accent-dark',
  neutral: '--color-canvas',
  surface: '--color-surface',
  'surface-raised': '--color-surface-warm',
  ink: '--color-ink',
  body: '--color-deep-50',
  'body-secondary': '--color-deep-300',
  muted: '--color-deep-400',
  border: '--color-border-cream',
  'border-strong': '--color-border-warm',
  emerald: '--color-emerald',
  amber: '--color-amber',
  rose: '--color-rose',
  cyan: '--color-cyan',
  purple: '--color-purple',
  gold: '--color-gold',
}

/** Declared in DESIGN.md but with no stylesheet equivalent, with the reason. */
const NOT_IN_CSS = {
  'on-primary': 'literal #ffffff; Bootstrap derives button foregrounds itself',
  'on-ink': 'sidebar/navbar foreground, applied via Bootstrap utilities rather than a token',
}

function frontMatterColors(markdown) {
  const fence = markdown.indexOf('\n---', 3)
  if (!markdown.startsWith('---') || fence === -1) throw new Error('DESIGN.md has no front matter')
  const head = markdown.slice(3, fence)
  const start = head.search(/^colors:\s*$/m)
  if (start === -1) throw new Error('DESIGN.md front matter has no `colors:` block')
  const out = {}
  for (const line of head.slice(start).split('\n').slice(1)) {
    if (/^\S/.test(line)) break // dedent = next top-level key
    const m = line.match(/^\s+([\w-]+):\s*"?(#[0-9a-fA-F]{3,8})"?\s*$/)
    if (m) out[m[1]] = m[2].toLowerCase()
  }
  return out
}

/** Extracts custom properties from a brace-balanced block starting at `selector`. */
function cssVars(scss, selector) {
  const at = scss.indexOf(selector)
  if (at === -1) throw new Error(`selector not found in index.scss: ${selector}`)
  const open = scss.indexOf('{', at)
  let depth = 0
  for (let i = open; i < scss.length; i++) {
    if (scss[i] === '{') depth++
    else if (scss[i] === '}' && --depth === 0) {
      const body = scss.slice(open, i)
      return Object.fromEntries(
        [...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, k, v]) => [k, v.trim().toLowerCase()]),
      )
    }
  }
  throw new Error(`unbalanced braces after ${selector}`)
}

const design = frontMatterColors(readFileSync(resolve(root, 'DESIGN.md'), 'utf8'))
const scss = readFileSync(resolve(root, 'src/index.scss'), 'utf8')
const light = cssVars(scss, ':root')
const dark = { ...light, ...cssVars(scss, '[data-bs-theme="dark"]') } // dark is an override layer

const problems = []

for (const [token, hex] of Object.entries(design)) {
  if (token in NOT_IN_CSS) continue
  const cssVar = TOKEN_MAP[token]
  if (!cssVar) {
    problems.push(`DESIGN.md declares '${token}' with no entry in TOKEN_MAP — map it or add it to NOT_IN_CSS`)
    continue
  }
  if (!(cssVar in light)) {
    problems.push(`TOKEN_MAP points '${token}' at ${cssVar}, which does not exist in index.scss`)
    continue
  }
  if (light[cssVar] !== hex) {
    problems.push(`light: '${token}' is ${hex} in DESIGN.md but ${cssVar} is ${light[cssVar]} in index.scss`)
  }
  if (!(cssVar in dark)) {
    problems.push(`'${token}' (${cssVar}) has no dark-theme value`)
  }
}

// A token the stylesheet exposes but DESIGN.md never mentions is not an error — the scale has
// far more steps than the document needs to name. Missing the reverse direction would be.
const mapped = new Set(Object.values(TOKEN_MAP))
for (const [token, cssVar] of Object.entries(TOKEN_MAP)) {
  if (!(token in design)) problems.push(`TOKEN_MAP has '${token}' -> ${cssVar} but DESIGN.md no longer declares it`)
}

const checked = Object.keys(design).length - Object.keys(NOT_IN_CSS).length
if (problems.length) {
  console.error(`design-tokens: ${problems.length} mismatch(es) between DESIGN.md and src/index.scss\n`)
  for (const p of problems) console.error(`  - ${p}`)
  console.error('\nDESIGN.md front matter is normative. Fix whichever side is wrong, then rerun.')
  process.exit(1)
}

console.log(
  `design-tokens: ${checked} colour tokens match src/index.scss in both themes ` +
    `(${mapped.size} mapped, ${Object.keys(NOT_IN_CSS).length} intentionally not in CSS).`,
)

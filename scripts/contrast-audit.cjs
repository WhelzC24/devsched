const { collectContrast, parseEvaluation } = require('./contrast-browser.cjs')
const fs = require('fs')
const path = require('path')


const PROBES = `
<div id="probes">
  <span class="p" data-n="body text on canvas"           style="color:var(--color-deep-200);background:var(--color-canvas)">x</span>
  <span class="p" data-n="secondary text on surface"     style="color:var(--color-deep-400);background:var(--color-surface)">x</span>
  <span class="p" data-n="secondary text on canvas"      style="color:var(--color-deep-400);background:var(--color-canvas)">x</span>
  <span class="p" data-n="secondary text on sunk well"   style="color:var(--color-deep-400);background:var(--color-surface-warm)">x</span>
  <span class="p" data-n="tertiary text on surface"      style="color:var(--color-deep-300);background:var(--color-surface)">x</span>
  <span class="p" data-n="heading on surface"            style="color:var(--color-deep-50);background:var(--color-surface)">x</span>
  <span class="p" data-n="link/accent on surface"        style="color:var(--color-accent);background:var(--color-surface)">x</span>
  <span class="p" data-n="link/accent on canvas"         style="color:var(--color-accent);background:var(--color-canvas)">x</span>
  <span class="p" data-n="canvas on accent (today roundel)" style="color:var(--color-canvas);background:var(--color-accent)">x</span>
  <span class="p" data-n="white on \$primary (bg-primary chips)" style="color:#fff;background:var(--bs-primary)">x</span>
  <span class="p" data-n="white on ink chrome"           style="color:#fff;background:var(--color-ink)">x</span>
  <span class="p" data-n="muted nav label on ink"        style="color:rgba(255,255,255,.42);background:var(--color-ink)">x</span>
  <span class="p" data-n="inactive nav on ink"           style="color:rgba(255,255,255,.5);background:var(--color-ink)">x</span>
  <span class="p" data-n="overdue text on surface"       style="color:var(--color-rose-dark);background:var(--color-surface)">x</span>
  <span class="p" data-n="due-soon text on surface"      style="color:var(--color-amber-dark);background:var(--color-surface)">x</span>
  <span class="p" data-n="complete text on surface"      style="color:var(--color-emerald-dark);background:var(--color-surface)">x</span>
  <span class="p" data-n="info text on surface"          style="color:var(--color-cyan);background:var(--color-surface)">x</span>
  <span class="p" data-n="plum text on surface"          style="color:var(--color-purple-dark);background:var(--color-surface)">x</span>
  <span class="p" data-n="ochre text on surface"         style="color:var(--color-gold-dark);background:var(--color-surface)">x</span>
</div>
<div id="nontext">
  <span class="p" data-n="focus ring vs surface"   style="color:var(--color-focus-ring);background:var(--color-surface)">x</span>
  <span class="p" data-n="focus ring vs canvas"    style="color:var(--color-focus-ring);background:var(--color-canvas)">x</span>
  <span class="p" data-n="hairline vs surface"     style="color:var(--color-border-cream);background:var(--color-surface)">x</span>
  <span class="p" data-n="strong rule vs surface"  style="color:var(--color-border-warm);background:var(--color-surface)">x</span>
  <span class="p" data-n="edge: overdue vs surface"  style="color:var(--color-rose);background:var(--color-surface)">x</span>
  <span class="p" data-n="edge: due-soon vs surface" style="color:var(--color-amber);background:var(--color-surface)">x</span>
  <span class="p" data-n="edge: complete vs surface" style="color:var(--color-emerald);background:var(--color-surface)">x</span>
</div>
<div id="btns">
  <input type="radio" class="btn-check" id="motion-inactive"><label for="motion-inactive" class="b motion-segmented-option" data-n="calendar inactive view" style="background:var(--color-surface-warm)">Week</label>
  <input type="radio" class="btn-check" id="motion-active" checked><label for="motion-active" class="b motion-segmented-option" data-n="calendar active view" style="background:var(--color-surface)">Month</label>
  <button class="b btn btn-primary" data-n="btn-primary">A</button>
  <button class="b btn btn-outline-secondary" data-n="btn-outline-secondary">A</button>
  <button class="b btn btn-outline-danger" data-n="btn-outline-danger">A</button>
  <button class="b btn btn-secondary" data-n="btn-secondary">A</button>
  <div class="auth-mode-card" style="background:var(--color-surface)">
    <input type="radio" class="btn-check" id="auth-inactive"><label for="auth-inactive" class="b btn btn-outline-primary" data-n="auth inactive tab" style="background:var(--color-surface)">Register</label>
    <input type="radio" class="btn-check" id="auth-active" checked><label for="auth-active" class="b btn btn-outline-primary" data-n="auth active tab">Sign In</label>
  </div>
</div>`

const lum = (c) => {
  const v = c.map((x) => {
    const s = x / 255
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]
}
const parse = (s) => {
  if (typeof s !== 'string' || !/^rgba?\(/.test(s)) throw new Error(`Invalid computed color: ${s}`)
  const values = s.match(/[\d.]+/g)?.slice(0, 3).map(Number)
  if (values?.length !== 3 || values.some(v => !Number.isFinite(v) || v < 0 || v > 255)) throw new Error(`Invalid computed color: ${s}`)
  return values
}
const ratio = (a, b) => {
  const [l1, l2] = [lum(parse(a)), lum(parse(b))].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

function auditData(data, theme, log = console.log) {
  for (const [group, count] of Object.entries({ text: 19, nontext: 7, btns: 8 })) {
    if (!Array.isArray(data?.[group]) || data[group].length !== count) {
      throw new Error(`Incomplete ${theme} ${group} probes; expected ${count}`)
    }
  }
  let fails = 0
  log(`\n-- ${theme.toUpperCase()} ------------------------------------`)
  log('  text (WCAG 1.4.3 - needs 4.5:1)')
  for (const r of data.text) {
    const v = ratio(r.fg, r.bg)
    const ok = v >= 4.5
    if (!ok) fails++
    log(`    ${ok ? 'PASS' : 'FAIL'}  ${v.toFixed(2).padStart(5)}:1  ${r.n}`)
  }
  log('  non-text (WCAG 1.4.11 - needs 3:1; hairlines exempt, listed for reference)')
  for (const r of data.nontext) {
    const v = ratio(r.fg, r.bg)
    const isRule = r.n.includes('rule') || r.n.includes('hairline')
    const ok = isRule || v >= 3
    if (!ok) fails++
    log(`    ${isRule ? 'info' : ok ? 'PASS' : 'FAIL'}  ${v.toFixed(2).padStart(5)}:1  ${r.n}`)
  }
  log('  buttons (resolved fg / bg / border)')
  for (const r of data.btns) {
    const bgOpaque = r.bg !== 'rgba(0, 0, 0, 0)'
    const against = bgOpaque ? r.bg : (theme === 'dark' ? 'rgb(15,16,19)' : 'rgb(241,242,244)')
    const v = ratio(r.fg, against)
    const ok = v >= 4.5
    if (!ok) fails++
    log(`    ${ok ? 'PASS' : 'FAIL'}  ${v.toFixed(2).padStart(5)}:1  ${r.n.padEnd(23)} fg=${r.fg} bg=${r.bg}`)
  }
  return fails
}

async function main() {
  const assets = path.resolve(__dirname, '../dist/assets')
  const cssFiles = fs.readdirSync(assets).filter(file => file.endsWith('.css')).sort()
  if (!cssFiles.length) throw new Error('No built stylesheet found; run npm run build first')
  const css = cssFiles.map(file => fs.readFileSync(path.join(assets, file), 'utf8')).join('\n')
  const results = await collectContrast(css, PROBES)
  let fails = 0
  for (const { theme, data } of results) fails += auditData(data, theme)
  console.log(`\n${fails === 0 ? 'All checked pairs pass.' : fails + ' FAILING pair(s).'}`)
  return fails === 0 ? 0 : 1
}

if (require.main === module) {
  main().then(code => { process.exitCode = code }).catch(error => {
    console.error(`Contrast audit failed: ${error.message}`)
    process.exitCode = 1
  })
}

module.exports = { auditData, parseEvaluation }

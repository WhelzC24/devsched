const { collectContrast } = require('./contrast-browser.cjs')
const path = require('path')
const { readBuildStyles } = require('./build-styles.cjs')


const { renderUiProof } = require('./ui-proof-components.cjs')
const PROBES = `<div id="forest-text" data-ds-ui>
  <span class="p" data-n="Forest text on canvas" style="color:var(--foreground);background:var(--background)">x</span>
  <span class="p" data-n="Forest text on card" style="color:var(--card-foreground);background:var(--card)">x</span>
  <span class="p" data-n="Forest secondary on card" style="color:var(--muted-foreground);background:var(--card)">x</span>
  <span class="p" data-n="Forest secondary on canvas" style="color:var(--muted-foreground);background:var(--background)">x</span>
  <span class="p" data-n="Forest primary action" style="color:var(--primary-foreground);background:var(--primary)">x</span>
  <span class="p" data-n="Forest secondary action" style="color:var(--secondary-foreground);background:var(--secondary)">x</span>
  <span class="p" data-n="Forest popover" style="color:var(--popover-foreground);background:var(--popover)">x</span>
  <span class="p" data-n="Forest danger" style="color:var(--destructive-foreground);background:var(--destructive)">x</span>
  <span class="p" data-n="Forest success" style="color:var(--success-foreground);background:var(--success)">x</span>
  <span class="p" data-n="Forest warning" style="color:var(--warning-foreground);background:var(--warning)">x</span>
  <span class="p" data-n="Forest information" style="color:var(--info-foreground);background:var(--info)">x</span>
  <span class="p" data-n="Forest selection" style="color:var(--accent-foreground);background:var(--accent)">x</span>
  <span class="p" data-n="Forest link on card" style="color:var(--link);background:var(--card)">x</span>
  <span class="p" data-n="Forest link on canvas" style="color:var(--link);background:var(--background)">x</span>
</div>
<div id="forest-ui" data-ds-ui>
  <span class="p" data-n="Forest focus on card" style="color:var(--ring);background:var(--card)">x</span>
  <span class="p" data-n="Forest focus on canvas" style="color:var(--ring);background:var(--background)">x</span>
  <span class="p" data-n="Forest input on card" style="color:var(--input);background:var(--card)">x</span>
  <span class="p" data-n="Forest input on canvas" style="color:var(--input);background:var(--background)">x</span>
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
  const groups = { forestText: [14, 4.5], forestUi: [4, 3], controls: [18, 4.5] }
  let failures = 0
  log(`\n-- ${theme.toUpperCase()} --`)
  for (const [group, [count, threshold]] of Object.entries(groups)) {
    if (!Array.isArray(data?.[group]) || data[group].length !== count) throw new Error(`Incomplete ${theme} ${group} probes; expected ${count}`)
    for (const row of data[group]) {
      const value = ratio(row.fg, row.bg)
      const ok = value >= threshold
      if (!ok) failures++
      log(`  ${ok ? 'PASS' : 'FAIL'} ${value.toFixed(2)}:1 ${row.n}`)
    }
  }
  return failures
}

async function main() {
  const { css } = readBuildStyles(path.resolve(__dirname, '../dist'))
  const results = await collectContrast(css, PROBES + await renderUiProof())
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

module.exports = { auditData }

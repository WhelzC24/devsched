const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const cssFile = fs.readdirSync('dist/assets').find((f) => f.endsWith('.css'))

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
  <button class="b btn btn-primary" data-n="btn-primary">A</button>
  <button class="b btn btn-outline-secondary" data-n="btn-outline-secondary">A</button>
  <button class="b btn btn-outline-danger" data-n="btn-outline-danger">A</button>
  <button class="b btn btn-secondary" data-n="btn-secondary">A</button>
</div>`

const lum = (c) => {
  const v = c.map((x) => {
    const s = x / 255
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]
}
const parse = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number)
const ratio = (a, b) => {
  const [l1, l2] = [lum(parse(a)), lum(parse(b))].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

;(async () => {
  const http = require('http')
  const PORT = 8201
  const types = { '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff' }
  const server = http.createServer((req, res) => {
    const f = path.join('dist', decodeURIComponent(req.url.split('?')[0]))
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end() }
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' })
    fs.createReadStream(f).pipe(res)
  }).listen(PORT)

  const browser = await chromium.launch()
  let fails = 0
  for (const theme of ['light', 'dark']) {
    fs.writeFileSync('dist/__audit.html',
      `<!doctype html><html data-bs-theme="${theme}"><head><meta charset="utf-8">
       <link rel="stylesheet" href="/assets/${cssFile}"></head><body>${PROBES}</body></html>`)
    const p = await browser.newPage()
    await p.goto(`http://127.0.0.1:${PORT}/__audit.html`, { waitUntil: 'networkidle' })

    const data = await p.evaluate(() => {
      const read = (sel) => [...document.querySelectorAll(sel)].map((el) => {
        const cs = getComputedStyle(el)
        return { n: el.dataset.n, fg: cs.color, bg: cs.backgroundColor, bd: cs.borderTopColor }
      })
      return { text: read('#probes .p'), nontext: read('#nontext .p'), btns: read('#btns .b') }
    })

    console.log(`\n── ${theme.toUpperCase()} ────────────────────────────────────`)
    console.log('  text (WCAG 1.4.3 — needs 4.5:1)')
    for (const r of data.text) {
      const v = ratio(r.fg, r.bg)
      const ok = v >= 4.5
      if (!ok) fails++
      console.log(`    ${ok ? 'PASS' : 'FAIL'}  ${v.toFixed(2).padStart(5)}:1  ${r.n}`)
    }
    console.log('  non-text (WCAG 1.4.11 — needs 3:1; hairlines exempt, listed for reference)')
    for (const r of data.nontext) {
      const v = ratio(r.fg, r.bg)
      const isRule = r.n.includes('rule') || r.n.includes('hairline')
      const ok = isRule || v >= 3
      if (!ok) fails++
      console.log(`    ${isRule ? 'info' : ok ? 'PASS' : 'FAIL'}  ${v.toFixed(2).padStart(5)}:1  ${r.n}`)
    }
    console.log('  buttons (resolved fg / bg / border)')
    for (const r of data.btns) {
      const bgOpaque = r.bg !== 'rgba(0, 0, 0, 0)'
      const against = bgOpaque ? r.bg : (theme === 'dark' ? 'rgb(15,16,19)' : 'rgb(241,242,244)')
      const v = ratio(r.fg, against)
      const ok = v >= 4.5
      if (!ok) fails++
      console.log(`    ${ok ? 'PASS' : 'FAIL'}  ${v.toFixed(2).padStart(5)}:1  ${r.n.padEnd(23)} fg=${r.fg} bg=${r.bg}`)
    }
    await p.close()
  }
  fs.unlinkSync('dist/__audit.html')
  await browser.close()
  server.close()
  console.log(`\n${fails === 0 ? 'All checked pairs pass.' : fails + ' FAILING pair(s).'}`)
})()

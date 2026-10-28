const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')
const { readBuildStyles } = require('./build-styles.cjs')
const { resolveBrowserExecutable } = require('./contrast-browser.cjs')

// Renders the real compiled stylesheet against representative app markup, so the
// redesign can be inspected without a Supabase session. The class names and
// component shapes below are lifted from the actual app (Layout chrome, Card,
// Pill, Table head, board columns).
const dist = path.resolve(__dirname, '../dist')
const styleLinks = readBuildStyles(dist).hrefs.map(href => `<link rel="stylesheet" href="${href}">`).join('')
let forestControls = ''

const page = (theme) => `<!doctype html>
<html data-bs-theme="${theme}"><head><meta charset="utf-8">${styleLinks}
<style>
  body { margin:0; }
  .sheet { display:grid; grid-template-columns: 236px 1fr; min-height:100vh; }
  .swatch { height:56px; border-radius:6px; border:1px solid var(--color-border-cream); }
</style></head><body>
<div class="ambient-bg"></div>
<nav class="navbar navbar-dark bg-dark px-3" style="height:56px;border-bottom:1px solid rgba(255,255,255,0.08)">
  <button class="btn btn-link text-white p-2">☰</button>
  <span class="text-white" style="font-family:var(--font-display);font-weight:700;letter-spacing:-0.01em">DevSched</span>
  <div class="ms-auto d-flex align-items-center gap-2">
    <span class="position-relative btn btn-link text-white p-2">🔔<span class="badge-pulse position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger" style="font-size:.6rem">3</span></span>
    <span class="rounded-circle bg-primary text-white fw-bold d-flex align-items-center justify-content-center" style="width:32px;height:32px;font-size:.8rem">WL</span>
  </div>
</nav>
<div class="sheet">
  <aside class="bg-dark pt-3 pb-2 px-2">
    <div class="label-eyebrow px-3 mb-2" style="color:rgba(255,255,255,.42)">Main</div>
    <a class="nav-link sidebar-row d-flex align-items-center gap-2 ps-3 pe-2 py-2 mb-1 active text-white fw-semibold">▦ <span class="flex-grow-1">Dashboard</span></a>
    <a class="nav-link sidebar-row d-flex align-items-center gap-2 ps-3 pe-2 py-2 mb-1 text-white-50">☑ <span class="flex-grow-1">My Tasks</span><span class="badge rounded-pill bg-white bg-opacity-25 text-white">12</span></a>
    <a class="nav-link sidebar-row d-flex align-items-center gap-2 ps-3 pe-2 py-2 mb-1 text-white-50">▤ <span class="flex-grow-1">Calendar</span></a>
    <a class="nav-link sidebar-row d-flex align-items-center gap-2 ps-3 pe-2 py-2 mb-1 text-white-50">▣ <span class="flex-grow-1">Projects</span></a>
    <div class="label-eyebrow px-3 mb-2 mt-4" style="color:rgba(255,255,255,.42)">Academic</div>
    <a class="nav-link sidebar-row d-flex align-items-center gap-2 ps-3 pe-2 py-2 mb-1 text-white-50">▥ <span class="flex-grow-1">My Courses</span></a>
    <a class="nav-link sidebar-row d-flex align-items-center gap-2 ps-3 pe-2 py-2 mb-1 text-white-50">▧ <span class="flex-grow-1">Priority Matrix</span></a>
  </aside>
  <div>
    <header class="px-4 py-3" style="border-bottom:1px solid var(--color-border-cream);background:var(--color-surface)">
      <h1 class="mb-0" style="font-family:var(--font-display);font-size:1.0625rem;font-weight:650;letter-spacing:var(--tracking-display);color:var(--color-deep-50)">Task Board</h1>
      <p class="mb-0 mt-1" style="font-size:var(--text-xs);color:var(--color-deep-400)">12 tasks across all courses</p>
    </header>
    <main class="px-4 pt-4 pb-4">
      ${forestControls}

      <div class="label-eyebrow mb-2">Status edge — the signature</div>
      <div class="d-flex flex-column gap-2 mb-4" style="max-width:560px">
        <div class="card-surface rounded-3 p-3 status-edge status-edge-late">
          <div class="d-flex justify-content-between align-items-center">
            <div><div class="fw-semibold" style="color:var(--color-deep-50)">Chapter 3 draft</div>
            <div class="font-mono" style="font-size:var(--text-2xs);color:var(--color-deep-400)">CS-401 · due 2 days ago</div></div>
            <span class="badge rounded-1 text-bg-danger px-2 py-1 fw-semibold">Overdue</span>
          </div>
        </div>
        <div class="card-surface rounded-3 p-3 status-edge status-edge-soon">
          <div class="d-flex justify-content-between align-items-center">
            <div><div class="fw-semibold" style="color:var(--color-deep-50)">Systems lab report</div>
            <div class="font-mono" style="font-size:var(--text-2xs);color:var(--color-deep-400)">IT-312 · due tomorrow</div></div>
            <span class="badge rounded-1 text-bg-warning px-2 py-1 fw-semibold">Due soon</span>
          </div>
        </div>
        <div class="card-surface rounded-3 p-3 status-edge status-edge-clear">
          <div class="d-flex justify-content-between align-items-center">
            <div><div class="fw-semibold" style="color:var(--color-deep-50)">Capstone proposal</div>
            <div class="font-mono" style="font-size:var(--text-2xs);color:var(--color-deep-400)">CS-401 · submitted</div></div>
            <span class="badge rounded-1 text-bg-success px-2 py-1 fw-semibold">Complete</span>
          </div>
        </div>
      </div>

      <div class="row g-3 mb-4">
        <div class="col-4"><div class="card-surface rounded-3 p-3 p-md-4">
          <div class="label-eyebrow mb-1">Open tasks</div>
          <div style="font-family:var(--font-display);font-size:2rem;font-weight:700;letter-spacing:-.02em;color:var(--color-deep-50)" class="tabular-nums">12</div>
          <div style="font-size:var(--text-xs);color:var(--color-deep-400)">across 4 courses</div>
        </div></div>
        <div class="col-4"><div class="card-surface rounded-3 p-3 p-md-4" style="background:color-mix(in srgb, var(--color-accent) 7%, var(--color-surface));border-color:color-mix(in srgb, var(--color-accent) 28%, transparent)">
          <div class="label-eyebrow mb-1">This week</div>
          <div style="font-family:var(--font-display);font-size:2rem;font-weight:700;letter-spacing:-.02em;color:var(--color-accent)" class="tabular-nums">5</div>
          <div style="font-size:var(--text-xs);color:var(--color-deep-400)">due before Friday</div>
        </div></div>
        <div class="col-4"><div class="card-surface rounded-3 p-3 p-md-4">
          <div class="label-eyebrow mb-1">Completion</div>
          <div style="font-family:var(--font-display);font-size:2rem;font-weight:700;letter-spacing:-.02em;color:var(--color-deep-50)" class="tabular-nums">68%</div>
          <div class="progress mt-2" style="height:6px"><div class="progress-bar" style="width:68%"></div></div>
        </div></div>
      </div>

      <div class="label-eyebrow mb-2">Controls</div>
      <div class="d-flex flex-wrap gap-2 align-items-center mb-3">
        <button class="btn btn-primary">Add task</button>
        <button class="btn btn-outline-secondary">Cancel</button>
        <button class="btn btn-outline-danger">Delete</button>
        <button class="btn btn-link">Ghost action</button>
        <input class="form-control" style="max-width:200px" placeholder="Search tasks">
        <select class="form-select" style="max-width:160px"><option>All courses</option></select>
      </div>
      <div class="d-flex flex-wrap gap-2 mb-4">
        <span class="badge rounded-1 text-bg-light px-3 py-1 fw-semibold">Neutral</span>
        <span class="badge rounded-1 text-bg-primary px-3 py-1 fw-semibold">Enrolled</span>
        <span class="badge rounded-1 pill-purple px-3 py-1 fw-semibold">Thesis</span>
        <span class="badge rounded-1 pill-gold px-3 py-1 fw-semibold">Institutional</span>
        <span class="badge rounded-1 text-bg-info px-3 py-1 fw-semibold">Announcement</span>
      </div>

      <div class="label-eyebrow mb-2">Roster table</div>
      <div class="card-surface rounded-3 mb-4" style="overflow:hidden">
      <table class="table mb-0"><thead><tr>
        <th style="font-size:var(--text-2xs);text-transform:uppercase;color:var(--color-deep-400)">Student</th>
        <th style="font-size:var(--text-2xs);text-transform:uppercase;color:var(--color-deep-400)">ID</th>
        <th style="font-size:var(--text-2xs);text-transform:uppercase;color:var(--color-deep-400)">Section</th>
        <th style="font-size:var(--text-2xs);text-transform:uppercase;color:var(--color-deep-400)">Submitted</th></tr></thead>
      <tbody>
        <tr><td>Whelzcy Mark Laniba</td><td class="font-mono">204513</td><td class="font-mono">BSCS-4A</td><td>18 / 22</td></tr>
        <tr><td>Angela Magallen</td><td class="font-mono">204518</td><td class="font-mono">BSCS-4A</td><td>21 / 22</td></tr>
        <tr><td>Jose Dela Cruz</td><td class="font-mono">204602</td><td class="font-mono">BSCS-4B</td><td>9 / 22</td></tr>
      </tbody></table></div>

      <div class="label-eyebrow mb-2">Board columns</div>
      <div class="row g-3">
        <div class="col-4"><div class="kanban-column">
          <div class="label-eyebrow mb-2">To do · 4</div>
          <div class="card-surface rounded-3 p-2 mb-2 status-edge status-edge-soon"><div style="font-size:var(--text-sm)">Draft survey questions</div></div>
          <div class="card-surface rounded-3 p-2 status-edge status-edge-plan"><div style="font-size:var(--text-sm)">Book defence room</div></div>
        </div></div>
        <div class="col-4"><div class="kanban-column">
          <div class="label-eyebrow mb-2">In progress · 2</div>
          <div class="card-surface rounded-3 p-2 status-edge status-edge-late"><div style="font-size:var(--text-sm)">Chapter 3 draft</div></div>
        </div></div>
        <div class="col-4"><div class="kanban-column">
          <div class="label-eyebrow mb-2">Done · 6</div>
          <div class="card-surface rounded-3 p-2 status-edge status-edge-clear"><div style="font-size:var(--text-sm)">Capstone proposal</div></div>
        </div></div>
      </div>
    </main>
  </div>
</div>
</body></html>`

async function main() {
  // Render the actual local React components, not a second imitation of them.
  const vite = await import('vite')
  const loader = await vite.createServer({ server: { middlewareMode: true }, appType: 'custom' })
  try {
    const { Button } = await loader.ssrLoadModule('/src/components/ui/button.tsx')
    const { Card, CardHeader, CardTitle, CardDescription, CardContent } = await loader.ssrLoadModule('/src/components/ui/card.tsx')
    const { Card: CompatibleCard } = await loader.ssrLoadModule('/src/components/base/card/card.tsx')
    const { SegmentedControl } = await loader.ssrLoadModule('/src/components/application/tabs/segmented-control.tsx')
    const React = require('react')
    const { renderToStaticMarkup } = require('react-dom/server')
    const e = React.createElement
    forestControls = renderToStaticMarkup(e('section', { className: 'ds-ui', style: { background: 'var(--background)', color: 'var(--foreground)', padding: 24, marginBottom: 24 } },
      e(Card, null,
        e(CardHeader, null, e(CardTitle, null, 'Forest + Cream'), e(CardDescription, null, 'Actual shared components - light and dark theme')),
        e(CardContent, { style: { display: 'flex', flexWrap: 'wrap', gap: 12 } },
          ...['default', 'secondary', 'outline', 'ghost', 'destructive', 'link'].map(variant => e(Button, { key: variant, variant }, variant)),
          e(Button, { disabled: true }, 'Disabled'))),
      e(CompatibleCard, { className: 'd-flex gap-3', 'data-proof': 'compatible-row', style: { marginTop: 16 } },
        e('span', null, 'Notification icon'), e('span', null, 'Notification message')),
      e('div', { 'data-proof': 'segmented-options', style: { marginTop: 16 } },
        e(SegmentedControl, { options: [{ id: 'all', label: 'All tasks' }, { id: 'personal', label: 'Personal tasks' }], value: 'all', onChange: () => {} }))))
  } finally {
    await loader.close()
  }
  const http = require('node:http')
  const output = path.resolve(__dirname, '../tmp/design-proof')
  fs.mkdirSync(output, { recursive: true })
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost')
    const theme = url.pathname.match(/^\/__proof-(light|dark)\.html$/)?.[1]
    if (theme) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      return res.end(page(theme))
    }
    const file = path.resolve(dist, '.' + decodeURIComponent(url.pathname))
    if (!file.startsWith(dist + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404)
      return res.end()
    }
    const types = { '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png' }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' })
    fs.createReadStream(file).pipe(res)
  })
  let browser
  try {
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve) })
    browser = await chromium.launch({ executablePath: resolveBrowserExecutable() })
    for (const theme of ['light', 'dark']) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 1100 }, deviceScaleFactor: 2, serviceWorkers: 'block' })
      try {
        const p = await ctx.newPage()
        await p.goto(`http://127.0.0.1:${server.address().port}/__proof-${theme}.html`, { waitUntil: 'networkidle' })
        await p.evaluate(() => document.fonts.ready)
        const controls = await p.locator('[data-slot="button"]').evaluateAll(buttons => buttons.map(button => {
          const s = getComputedStyle(button)
          return { variant: button.dataset.variant, background: s.backgroundColor, color: s.color, height: s.height, radius: s.borderRadius, font: s.fontFamily }
        }))
        if (controls.length !== 7 || controls[0].height !== '40px' || !controls[0].font.includes('Inter')) throw new Error('Shared component styles did not compile correctly')
        const compatibility = await p.evaluate(() => {
          const row = document.querySelector('[data-proof="compatible-row"]')
          const [first, second] = [...row.children].map(child => child.getBoundingClientRect())
          const labels = [...document.querySelectorAll('[data-proof="segmented-options"] label')]
          const backgrounds = labels.map(label => getComputedStyle(label).backgroundColor)
          return { rowIsHorizontal: second.x > first.x && Math.abs(second.y - first.y) < 1, selectionIsDistinct: backgrounds[0] !== backgrounds[1] }
        })
        if (!compatibility.rowIsHorizontal || !compatibility.selectionIsDistinct) throw new Error(`Compatibility layout regression: ${JSON.stringify(compatibility)}`)
        const screenshot = path.join(output, `proof-${theme}.png`)
        await p.screenshot({ path: screenshot, fullPage: true })
        console.log(JSON.stringify({ theme, screenshot, controls }))
      } finally { await ctx.close() }
    }
  } finally {
    await browser?.close()
    if (server.listening) await new Promise(resolve => server.close(resolve))
  }
}
main().catch(error => { console.error(error); process.exitCode = 1 })

const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

// Renders the real compiled stylesheet against representative app markup, so the
// redesign can be inspected without a Supabase session. The class names and
// component shapes below are lifted from the actual app (Layout chrome, Card,
// Pill, Table head, board columns).
const cssFile = fs.readdirSync('dist/assets').find((f) => f.endsWith('.css'))
const cssHref = '/assets/' + cssFile

const page = (theme) => `<!doctype html>
<html data-bs-theme="${theme}"><head><meta charset="utf-8"><link rel="stylesheet" href="${cssHref}">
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

;(async () => {
  const http = require('http')
  const PORT = 8199
  const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png' }
  const server = http.createServer((req, res) => {
    const file = path.join('dist', decodeURIComponent(req.url.split('?')[0]))
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end() }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' })
    fs.createReadStream(file).pipe(res)
  }).listen(PORT)

  const browser = await chromium.launch()
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 1100 }, deviceScaleFactor: 2 })
    const p = await ctx.newPage()
    fs.writeFileSync(`dist/__proof-${theme}.html`, page(theme))
    await p.goto(`http://127.0.0.1:${PORT}/__proof-${theme}.html`, { waitUntil: 'networkidle' })
    await p.evaluate(() => document.fonts.ready)
    await p.waitForTimeout(400)
    await p.screenshot({ path: `/tmp/proof-${theme}.png`, fullPage: true })
    await ctx.close()
    console.log('rendered', theme)
  }
  await browser.close()
  server.close()
  for (const t of ['light', 'dark']) fs.unlinkSync(`dist/__proof-${t}.html`)
})()

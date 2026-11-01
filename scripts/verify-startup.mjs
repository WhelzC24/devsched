import assert from 'node:assert/strict'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { createRequire } from 'node:module'
import { chromium } from 'playwright'
const { resolveBrowserExecutable } = createRequire(import.meta.url)('./contrast-browser.cjs')
const html = await readFile('dist/index.html', 'utf8')
const entry = html.match(/<script[^>]+src="([^"]+)"/)[1]
const entryBytes = await readFile('dist' + entry)
const result = { entry, bytes: entryBytes.length, gzip: gzipSync(entryBytes).length, pages: [] }
const browser = await chromium.launch({ executablePath: resolveBrowserExecutable() })
try {
  for (const width of [1440,390]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, serviceWorkers: 'block' })
    const page = await context.newPage(), requests = []
    page.on('request', request => { if (request.resourceType() === 'script') requests.push(new URL(request.url()).pathname) })
    await page.goto('http://127.0.0.1:4177/auth?view=intro')
    await page.getByRole('heading', { name: 'Make room for the work that matters.' }).waitFor()
    await page.waitForLoadState('networkidle')
    result.pages.push({ width, scripts: requests })
    assert.ok(!requests.some(path => /\/AppShell-|\/StatusSurfaceStack-/.test(path)), 'Public intro must not fetch private workspace chunks')
    await context.close()
  }
} finally { await browser.close() }
await mkdir('tmp/pwa-fixes', { recursive: true })
await writeFile('tmp/pwa-fixes/startup.json', JSON.stringify(result, null, 2))
console.log(JSON.stringify(result, null, 2))
assert.ok(result.bytes < 180000, `Initial application entry exceeds 180 KB: ${result.bytes}`)

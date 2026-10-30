import assert from 'node:assert/strict'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { createRequire } from 'node:module'
import { createClient } from '@supabase/supabase-js'

// Uses disposable local QA accounts only. Never accept a hosted fixture target.
const fixture = JSON.parse(await readFile(process.env.LAYOUT_FIXTURE || 'tmp/course-lifecycle-fixture.json', 'utf8'))
assert.equal(fixture.apiUrl, 'http://127.0.0.1:55421')
const base = process.env.LAYOUT_URL || 'http://127.0.0.1:4177'
assert.equal(new URL(base).hostname, '127.0.0.1')
const output = 'tmp/ui-layout-fixes'
await mkdir(output, { recursive: true })
const failures = [], checks = []
const widths = process.env.LAYOUT_WIDTHS?.split(',').map(Number) || [320, 390, 768, 1024, 1440]
const { resolveBrowserExecutable } = createRequire(import.meta.url)('./contrast-browser.cjs')
const browser = await chromium.launch({ executablePath: resolveBrowserExecutable() })
async function check(name, fn) {
  try { assert.ok(await fn(), name); checks.push(name) }
  catch (error) { failures.push({ name, error: error.message }) }
}
async function contained(locator) {
  return locator.evaluate(e => {
    const range = document.createRange(); range.selectNodeContents(e)
    const rects = [...range.getClientRects()]
    for (let p = e; p; p = p.parentElement) {
      const b = p.getBoundingClientRect(), style = getComputedStyle(p)
      if (p === e || ['hidden', 'clip'].includes(style.overflowX)) {
        if (rects.some(r => r.left < b.left - 1 || r.right > b.right + 1)) return false
      }
    }
    return true
  })
}
async function unbrokenTextFits(locator) {
  // A text locator stops matching after replacing its content; pin the element.
  const element = await locator.elementHandle()
  assert.ok(element)
  const original = await element.textContent()
  try {
    await element.evaluate(e => { e.textContent = 'LongUnbrokenMetadata'.repeat(12) })
    return await contained(element)
  } finally {
    await element.evaluate((e, text) => { e.textContent = text }, original)
    await element.dispose()
  }
}
try {
  for (const user of fixture.users) {
    const auth = createClient(fixture.apiUrl, fixture.anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data, error } = await auth.auth.signInWithPassword({ email: user.email, password: user.password })
    if (error) throw error
    const context = await browser.newContext({ serviceWorkers: 'block' })
    await context.addInitScript(({ session }) => {
      localStorage.setItem('sb-127-auth-token', JSON.stringify(session))
    }, { session: data.session })
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    for (const width of widths) for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 })
      const prefix = `${user.role}-${width}-${theme}`
      async function visit(route, name) {
        await page.goto(base + route)
        await page.waitForLoadState('networkidle')
        if (page.url().includes('/welcome')) {
          await page.getByRole('button', { name: 'Open my workspace' }).click()
          await page.goto(base + route)
          await page.waitForLoadState('networkidle')
        }
        await page.locator('.ds-topbar').waitFor()
        await page.evaluate(async theme => { document.documentElement.dataset.bsTheme = theme; await document.fonts.ready }, theme)
        await page.screenshot({ path: `${output}/${prefix}-${name}.png`, animations: 'disabled' })
        await check(`${prefix} ${name} document fits`, () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      }
      await visit('/profile', 'profile')
      await check(`${prefix} profile email fits`, () => contained(page.getByText(user.email, { exact: true }).first()))
      await check(`${prefix} unbroken profile email fits`, () => unbrokenTextFits(page.getByText(user.email, { exact: true }).first()))
      await check(`${prefix} avatar initials contrast >= 4.5`, () => page.locator('[data-avatar]').evaluateAll(es => {
        const luminance = rgb => { const a = rgb.match(/[\d.]+/g).slice(0, 3).map(Number).map(x => x / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126*a[0]+.7152*a[1]+.0722*a[2] }
        return es.length > 0 && es.every(e => {
          const text = e.querySelector('span'), fill = e.firstElementChild
          if (!text || !fill) return false
          const a = luminance(getComputedStyle(text).color), b = luminance(getComputedStyle(fill).backgroundColor)
          return (Math.max(a,b)+.05)/(Math.min(a,b)+.05) >= 4.5
        })
      }))
      await visit('/projects', 'projects')
      await check(`${prefix} project course badge fits`, () => contained(page.getByText(/Human-Computer Interaction and Collaborative Software Engineering/).first()))
      await check(`${prefix} unbroken course badge fits`, () => unbrokenTextFits(page.getByText(/Human-Computer Interaction and Collaborative Software Engineering/).first()))
      await visit(`/projects/${fixture.projectId}`, 'workspace')
      await check(`${prefix} workspace course badge fits`, () => contained(page.getByText(/^Course:.*Human-Computer/)))
      await visit(`/courses/${fixture.courseId}`, 'course')
      await check(`${prefix} course statistic labels fit`, () => page.getByText('Assignments', { exact: true }).evaluateAll(es => es.filter(e => e.tagName === 'DIV').every(e => e.scrollWidth <= e.clientWidth + 1)))
      if (user.role !== 'student') {
        const route = user.role === 'admin' ? '/admin-dashboard?tab=projects' : '/instructor-dashboard?tab=students'
        await visit(route, 'staff')
        if (width >= 1100) await check(`${prefix} sidebar summaries readable`, async () => {
          const label = page.getByText(user.role === 'admin' ? 'Active workspace' : 'Current totals', { exact: true })
          return contained(label)
        })
        if (user.role === 'admin') await check(`${prefix} project action usable`, async () => {
          const link = page.locator(`a[href="/projects/${fixture.projectId}"]`).filter({ hasText: 'Open Workspace' })
          await link.scrollIntoViewIfNeeded()
          return link.evaluate(e => { const r=e.getBoundingClientRect(); return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('a') === e })
        })
      }
    }
    await context.close()
    await auth.auth.signOut({ scope: 'local' })
  }
} finally { await browser.close() }
await writeFile(`${output}/results.json`, JSON.stringify({ passed: checks.length, failures }, null, 2))
console.log(JSON.stringify({ passed: checks.length, failures }, null, 2))
if (failures.length) process.exitCode = 1

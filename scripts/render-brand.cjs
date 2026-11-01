// Browser SVG export avoids a platform-specific Cairo DLL dependency on Windows.
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')
const { resolveBrowserExecutable } = require('./contrast-browser.cjs')

async function main() {
  const root = path.resolve(__dirname, '..')
  const jobs = JSON.parse(fs.readFileSync(0, 'utf8'))
  const font = fs.readFileSync(path.join(root, 'node_modules/@fontsource/inter/files/inter-latin-600-normal.woff2')).toString('base64')
  const browser = await chromium.launch({ executablePath: resolveBrowserExecutable() })
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1, serviceWorkers: 'block' })
    for (const job of jobs) {
      const output = path.resolve(root, job.path)
      if (!output.startsWith(root + path.sep)) throw new Error('Brand output must remain inside the project')
      fs.mkdirSync(path.dirname(output), { recursive: true })
      await page.setViewportSize({ width: job.width, height: job.height })
      await page.setContent(`<html><head><style>@font-face{font-family:Inter;font-weight:600;src:url(data:font/woff2;base64,${font})}body{margin:0}svg{display:block;width:100vw;height:100vh}</style></head><body>${job.svg}</body></html>`)
      await page.evaluate(() => document.fonts.ready)
      await page.locator('svg').screenshot({ path: output, omitBackground: true })
      console.log(`${path.relative(root, output)} ${job.width}x${job.height}`)
    }
  } finally { await browser.close() }
}
main().catch(error => { console.error(error.message); process.exitCode = 1 })

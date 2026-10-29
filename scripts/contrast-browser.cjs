const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')

function resolveBrowserExecutable(env = process.env, exists = fs.existsSync) {
  if (env.CHROME_PATH) return env.CHROME_PATH
  if (env.HELIUM_PATH) return env.HELIUM_PATH

  const candidates = []
  if (env.LOCALAPPDATA) {
    candidates.push(
      path.win32.join(env.LOCALAPPDATA, 'imput', 'Helium', 'Application', 'chrome.exe')
    )
  }
  return candidates.find(exists)
}

async function collectContrast(css, probes) {
  const browser = await chromium.launch({ executablePath: resolveBrowserExecutable() })
  try {
    const results = []
    for (const theme of ['light', 'dark']) {
      const context = await browser.newContext({ serviceWorkers: 'block' })
      try {
        const page = await context.newPage()
        await page.setContent(`<!doctype html><html data-bs-theme="${theme}"><head><meta charset="utf-8"><style>${css}</style></head><body>${probes}</body></html>`)
        const read = async selector => page.locator(selector).evaluateAll(elements => {
          const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1
          const context = canvas.getContext('2d', { willReadFrequently: true })
          const rgba = value => { context.clearRect(0, 0, 1, 1); context.fillStyle = value; context.fillRect(0, 0, 1, 1); return [...context.getImageData(0, 0, 1, 1).data] }
          const over = (top, bottom) => { const a = top[3] / 255; return top.slice(0, 3).map((v, i) => v * a + bottom[i] * (1 - a)).concat(255) }
          const rgb = value => `rgb(${value.slice(0, 3).map(Math.round).join(', ')})`
          return elements.map(element => {
            let background = [255, 255, 255, 255]
            const ancestors = []; for (let node = element; node; node = node.parentElement) ancestors.unshift(node)
            for (const node of ancestors) background = over(rgba(getComputedStyle(node).backgroundColor), background)
            const style = getComputedStyle(element)
            return { n: element.dataset.n || element.dataset.contrastControl, fg: rgb(over(rgba(style.color), background)), bg: rgb(background), bd: rgb(over(rgba(style.borderTopColor), background)) }
          })
        })
        const forestText = await read('#forest-text .p'), forestUi = await read('#forest-ui .p')
        const controls = []
        for (const state of ['normal', 'hover', 'focus']) {
          for (const control of await page.locator('[data-contrast-control]').all()) {
            await page.mouse.move(0, 0)
            if (state === 'normal') await control.blur()
            if (state === 'hover') await control.hover()
            if (state === 'focus') { await page.keyboard.press('Tab'); await control.focus() }
            await page.waitForTimeout(180)
            const name = await control.getAttribute('data-contrast-control')
            const [row] = await read(`[data-contrast-control="${name}"]`)
            controls.push({ ...row, n: `${name} / ${state}` })
          }
        }
        results.push({ theme, data: { forestText, forestUi, controls } })
      } finally { await context.close() }
    }
    return results
  } finally { await browser.close() }
}
module.exports = { collectContrast, resolveBrowserExecutable }

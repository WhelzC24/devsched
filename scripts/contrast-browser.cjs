const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const { Client } = require('@modelcontextprotocol/sdk/client/index.js')
const { StdioClientTransport } = require('@modelcontextprotocol/sdk/client/stdio.js')

function toolText(result) {
  const text = (result.content ?? []).filter(item => item.type === 'text').map(item => item.text).join('\n')
  if (result.isError) throw new Error(text || 'DevTools MCP tool failed')
  return text
}

function parseEvaluation(result) {
  const match = toolText(result).match(/```json\s*([\s\S]*?)\s*```/)
  if (!match) throw new Error('DevTools MCP returned no evaluation JSON')
  return JSON.parse(match[1])
}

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
  // Serve only this audit fixture. No generated files or application sessions are needed.
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost')
    if (url.pathname === '/audit.css') {
      res.writeHead(200, { 'Content-Type': 'text/css' })
      return res.end(css)
    }
    if (url.pathname === '/audit.html' && ['light', 'dark'].includes(url.searchParams.get('theme'))) {
      res.writeHead(200, { 'Content-Type': 'text/html' })
      return res.end(`<!doctype html><html data-bs-theme="${url.searchParams.get('theme')}"><head><meta charset="utf-8"><link rel="stylesheet" href="/audit.css"></head><body>${probes}</body></html>`)
    }
    res.writeHead(404)
    res.end()
  })
  const bin = path.resolve(path.dirname(require.resolve('chrome-devtools-mcp/package.json')), 'build/src/bin/chrome-devtools-mcp.js')
  const executablePath = resolveBrowserExecutable()
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [bin, '--headless', '--isolated', '--no-usage-statistics', '--no-performance-crux',
      ...(executablePath ? ['--executablePath', executablePath] : [])],
    env: { ...process.env, CHROME_DEVTOOLS_MCP_NO_UPDATE_CHECKS: '1' },
    stderr: 'pipe',
  })
  let diagnostics = ''
  transport.stderr?.on('data', chunk => { diagnostics = (diagnostics + chunk).slice(-4000) })
  const client = new Client({ name: 'devsched-contrast-audit', version: '1.0.0' })
  const call = (name, args) => client.callTool({ name, arguments: args }, undefined, { timeout: 60000 })
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject)
      server.listen(0, '127.0.0.1', resolve)
    })
    await client.connect(transport, { timeout: 30000 })
    const results = []
    for (const theme of ['light', 'dark']) {
      const url = `http://127.0.0.1:${server.address().port}/audit.html?theme=${theme}`
      let pageId
      let pages
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          pages = toolText(await call('new_page', { url, timeout: 30000 }))
          break
        } catch (error) {
          if (!String(error?.message).includes('net::ERR_ABORTED') || attempt === 1) throw error
        }
      }
      const page = pages?.split('\n').find(line => line.includes(url))?.match(/^(\d+):/)
      if (!page) throw new Error('DevTools MCP did not return the audit page ID')
      pageId = Number(page[1])
      const data = parseEvaluation(await call('evaluate_script', {
        pageId,
        waitForStableDom: false,
        function: `async () => {
          const stylesheetReady = () => document.readyState === 'complete' &&
            document.styleSheets.length > 0 &&
            getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim();
          for (let attempt = 0; attempt < 30 && !stylesheetReady(); attempt++) {
            await new Promise(resolve => setTimeout(resolve, 100));
          }
          if (!stylesheetReady()) {
            throw new Error('Audit stylesheet did not load');
          }
          const read = (sel) => [...document.querySelectorAll(sel)].map((el) => {
            const cs = getComputedStyle(el);
            return { n: el.dataset.n, fg: cs.color, bg: cs.backgroundColor, bd: cs.borderTopColor };
          });
          return { text: read('#probes .p'), nontext: read('#nontext .p'), btns: read('#btns .b'), forestText: read('#forest-text .p'), forestUi: read('#forest-ui .p') };
        }`,
      }))
      results.push({ theme, data })
      toolText(await call('close_page', { pageId }))
    }
    return results
  } catch (error) {
    throw new Error(`${error.message}${diagnostics ? `\nDevTools MCP: ${diagnostics.trim()}` : ''}`)
  } finally {
    // Closing stdin asks the pinned MCP server to close its isolated Chrome process.
    try { await client.close() } finally {
      await transport.close()
      server.closeAllConnections()
      if (server.listening) await new Promise(resolve => server.close(resolve))
    }
  }
}

module.exports = { collectContrast, parseEvaluation, resolveBrowserExecutable }

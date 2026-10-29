const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const { chromium } = require('playwright')
const { resolveBrowserExecutable } = require('./contrast-browser.cjs')
const { readBuildStyles } = require('./build-styles.cjs')
const { renderUiProof } = require('./ui-proof-components.cjs')

async function main() {
  const dist = path.resolve(__dirname, '../dist'), output = path.resolve(__dirname, '../tmp/design-proof')
  const { hrefs, css } = readBuildStyles(dist)
  if (/--bs-body-color|\.btn-primary/.test(css)) throw new Error('Legacy Bootstrap styles remain in the build')
  const markup = await renderUiProof()
  fs.mkdirSync(output, { recursive: true })
  const server = http.createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost')
    const theme = url.pathname.match(/^\/__proof-(light|dark)\.html$/)?.[1]
    if (theme) {
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      return response.end(`<!doctype html><html data-bs-theme="${theme}"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>DevSched component proof</title>${hrefs.map(href=>`<link rel="stylesheet" href="${href}">`).join('')}</head><body>${markup}</body></html>`)
    }
    const file = path.resolve(dist, '.' + decodeURIComponent(url.pathname))
    if (!file.startsWith(dist + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { response.writeHead(404); return response.end() }
    const types={'.css':'text/css','.woff2':'font/woff2','.woff':'font/woff','.png':'image/png'}
    response.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(response)
  })
  let browser
  try {
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)})
    browser=await chromium.launch({executablePath:resolveBrowserExecutable()})
    for(const theme of ['light','dark'])for(const mobile of [false,true]) {
      const context=await browser.newContext({viewport:{width:mobile?390:1280,height:1000},deviceScaleFactor:2,isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'})
      try {
        const page=await context.newPage();await page.goto(`http://127.0.0.1:${server.address().port}/__proof-${theme}.html`,{waitUntil:'networkidle'});await page.evaluate(()=>document.fonts.ready)
        const result=await page.evaluate(()=>{
          const controls=[...document.querySelectorAll('[data-contrast-control]')].map(e=>({height:e.getBoundingClientRect().height,font:getComputedStyle(e).fontFamily}))
          const row=document.querySelector('[data-proof=compatible-row]'),[first,second]=[...row.children].map(e=>e.getBoundingClientRect())
          const selected=[...document.querySelectorAll('input[type=radio] + label')].map(e=>getComputedStyle(e).backgroundColor)
          const track=document.querySelector('[role=switch]'),box=track.getBoundingClientRect(),target=track.labels[0].getBoundingClientRect()
          return {controls,horizontal:second.x>first.x&&Math.abs(second.y-first.y)<1,distinct:selected.length===2&&selected[0]!==selected[1],track:[box.width,box.height],target:[target.width,target.height],overflow:document.documentElement.scrollWidth>innerWidth}
        })
        if(result.controls.length!==6||result.controls.some(e=>e.height<(mobile?44:40)||!e.font.includes('Inter'))||!result.horizontal||!result.distinct||result.overflow||result.track[1]!==24||result.target[0]<44||result.target[1]<44)throw new Error(`Component proof failed: ${JSON.stringify({theme,mobile,...result})}`)
        const screenshot=path.join(output,`proof-${theme}${mobile?'-mobile':''}.png`);await page.screenshot({path:screenshot,fullPage:true});console.log(JSON.stringify({theme,mobile,screenshot,...result}))
      } finally {await context.close()}
    }
  } finally {await browser?.close();if(server.listening)await new Promise(resolve=>server.close(resolve))}
}
main().catch(error=>{console.error(error);process.exitCode=1})

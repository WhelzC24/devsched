const fs = require('node:fs')
const path = require('node:path')

/** Entry styles keep HTML load order; scoped lazy-route chunks follow stably. */
function readBuildStyles(directory) {
  const root = path.resolve(directory)
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  const files = []
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    if (!/\brel\s*=\s*(['"])stylesheet\1/i.test(tag)) continue
    const href = tag.match(/\bhref\s*=\s*(['"])(.*?)\1/i)?.[2]
    if (!href) continue
    const relative = decodeURIComponent(href.split(/[?#]/)[0]).replace(/^\/+/, '')
    const file = path.resolve(root, relative)
    const within = path.relative(root, file)
    if (within.startsWith('..' + path.sep) || path.isAbsolute(within)) throw new Error('Stylesheet is outside the build directory')
    if (!fs.existsSync(file)) throw new Error(`Declared stylesheet is missing: ${relative}`)
    if (!files.includes(file)) files.push(file)
  }
  const assets = path.join(root, 'assets')
  for (const name of fs.readdirSync(assets).filter(name => name.endsWith('.css')).sort()) {
    const file = path.join(assets, name)
    if (!files.includes(file)) files.push(file)
  }
  if (!files.length) throw new Error('No built stylesheet found; run npm run build first')
  return {
    hrefs: files.map(file => '/' + path.relative(root, file).split(path.sep).join('/')),
    css: files.map(file => fs.readFileSync(file, 'utf8')).join('\n'),
  }
}

module.exports = { readBuildStyles }

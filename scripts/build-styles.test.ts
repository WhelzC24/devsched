import { createRequire } from 'node:module'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const { readBuildStyles } = require('./build-styles.cjs')
const created: string[] = []
function fixture(index: string) {
  const dist = mkdtempSync(path.join(tmpdir(), 'devsched-build-styles-'))
  created.push(dist)
  mkdirSync(path.join(dist, 'assets'))
  writeFileSync(path.join(dist, 'index.html'), index)
  return dist
}
afterEach(() => {
  for (const dist of created.splice(0)) {
    if (path.dirname(dist) !== path.resolve(tmpdir()) || !path.basename(dist).startsWith('devsched-build-styles-')) throw new Error('Unsafe fixture cleanup')
    rmSync(dist, { recursive: true, force: true })
  }
})

it('keeps entry stylesheet precedence before additional route chunks', () => {
  const dist = fixture('<link href="/assets/z-main.css" rel="stylesheet"><link rel="stylesheet" href="/assets/b-shared.css">')
  writeFileSync(path.join(dist, 'assets/z-main.css'), 'main {}')
  writeFileSync(path.join(dist, 'assets/b-shared.css'), 'shared {}')
  writeFileSync(path.join(dist, 'assets/a-route.css'), 'route {}')
  const result = readBuildStyles(dist)
  expect(result.hrefs).toEqual(['/assets/z-main.css', '/assets/b-shared.css', '/assets/a-route.css'])
  expect(result.css).toBe('main {}\nshared {}\nroute {}')
})

it('fails when a declared entry stylesheet is missing instead of auditing partial CSS', () => {
  const dist = fixture('<link rel="stylesheet" href="/assets/missing.css">')
  writeFileSync(path.join(dist, 'assets/route.css'), 'route {}')
  expect(() => readBuildStyles(dist)).toThrow(/missing/i)
})

it('rejects a stylesheet outside the build directory', () => {
  const dist = fixture('<link rel="stylesheet" href="../private.css">')
  expect(() => readBuildStyles(dist)).toThrow(/outside/i)
})

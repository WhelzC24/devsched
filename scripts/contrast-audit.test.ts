import { createRequire } from 'node:module'
import { expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const { auditData, parseEvaluation } = require('./contrast-audit.cjs')
const pair = { n: 'sample', fg: 'rgb(0, 0, 0)', bg: 'rgb(255, 255, 255)', bd: 'rgb(0, 0, 0)' }
const passing = () => ({ text: Array(19).fill(pair), nontext: Array(7).fill(pair), btns: Array(4).fill(pair) })

it('passes high contrast and counts text, non-text and button failures', () => {
  expect(auditData(passing(), 'light', () => {})).toBe(0)
  const data = passing()
  data.text[0] = { ...pair, fg: pair.bg }
  data.nontext[0] = { ...pair, fg: pair.bg }
  data.btns[0] = { ...pair, fg: pair.bg }
  expect(auditData(data, 'dark', () => {})).toBe(3)
})

it('retains informational hairlines and the transparent-button fallback', () => {
  const data = passing()
  data.nontext[0] = { ...pair, n: 'hairline vs surface', fg: pair.bg }
  data.btns[0] = { ...pair, bg: 'rgba(0, 0, 0, 0)' }
  expect(auditData(data, 'light', () => {})).toBe(0)
  expect(auditData(data, 'dark', () => {})).toBe(1)
})

it('rejects incomplete probes and malformed colors instead of passing an empty audit', () => {
  expect(() => auditData({ text: [], nontext: [], btns: [] }, 'light')).toThrow(/probe/i)
  const data = passing()
  data.text[0] = { ...pair, fg: 'not a color' }
  expect(() => auditData(data, 'light', () => {})).toThrow(/color/i)
})

it('accepts evaluation JSON and rejects MCP tool errors or missing results', () => {
  const data = passing()
  expect(parseEvaluation({ content: [{ type: 'text', text: 'Script ran:\n```json\n' + JSON.stringify(data) + '\n```' }] })).toEqual(data)
  expect(() => parseEvaluation({ isError: true, content: [{ type: 'text', text: 'Browser failed' }] })).toThrow(/Browser failed/)
  expect(() => parseEvaluation({ content: [] })).toThrow(/JSON/)
})

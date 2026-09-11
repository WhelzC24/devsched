import { describe, expect, it } from 'vitest'
import { parseScheduleCsv } from './scheduleCsv'

describe('parseScheduleCsv', () => {
  it('preserves quoted commas, escaped quotes, and CRLF rows', () => {
    expect(parseScheduleCsv('Title,Location\r\n"Thesis, Defense","Room ""A"""\r\n')).toEqual([
      ['Title', 'Location'],
      ['Thesis, Defense', 'Room "A"'],
    ])
  })

  it('drops blank trailing rows without dropping populated fields', () => {
    expect(parseScheduleCsv('Title,Date\nExam,2026-08-01\n\n')).toEqual([
      ['Title', 'Date'],
      ['Exam', '2026-08-01'],
    ])
  })
})

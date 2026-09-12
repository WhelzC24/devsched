import { describe, expect, it } from 'vitest'
import { studentIdValidationError } from './onboarding'

describe('studentIdValidationError', () => {
  it('requires an ID before onboarding can complete', () => {
    expect(studentIdValidationError('')).toBe('Please enter your student ID.')
  })

  it('rejects IDs other than exactly six digits', () => {
    expect(studentIdValidationError('71722')).toBe('Student ID must be exactly 6 digits, e.g. 717224.')
    expect(studentIdValidationError('717224A')).toBe('Student ID must be exactly 6 digits, e.g. 717224.')
  })

  it('accepts an official six-digit student ID', () => {
    expect(studentIdValidationError('717224')).toBeNull()
  })
})

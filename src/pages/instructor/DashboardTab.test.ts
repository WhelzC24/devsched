import { expect, it } from 'vitest'
import { canSaveDeadlineReschedules } from './dashboardRescheduleModel'

it('requires an online connection before a deadline reschedule can be saved', () => {
  expect(canSaveDeadlineReschedules(false, false, 1)).toBe(false)
  expect(canSaveDeadlineReschedules(true, false, 1)).toBe(true)
})

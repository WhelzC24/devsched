import { expect, it } from 'vitest'
import { compareTaskPriority } from './taskPriority'

it('orders urgent work first and preserves ties', () => {
  const tasks = ['low', 'critical', 'medium', 'high', 'critical', null, 'unknown'].map((priority, id) => ({ priority, id }))
  expect(tasks.sort(compareTaskPriority).map(t => t.id)).toEqual([1, 4, 3, 2, 0, 5, 6])
})

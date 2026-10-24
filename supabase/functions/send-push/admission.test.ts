import { expect, it, vi } from 'vitest'
import { filterPushRecipients } from './admission'

it('uses server admission filtering even for direct recipients', async () => {
  const rpc = vi.fn(async () => ({ data: [], error: null }))
  await expect(filterPushRecipients(rpc, ['pending'], { user_id: 'pending', type: 'info', link: '/' })).resolves.toEqual([])
  expect(rpc).toHaveBeenCalledWith('filter_active_notification_recipients', { p_ids: ['pending'], p_status_notice: false })
})
it('permits the own-account status notice but never a broadcast applicant exception', async () => {
  const rpc = vi.fn(async () => ({ data: ['applicant'], error: null }))
  await filterPushRecipients(rpc, ['applicant'], { user_id: 'applicant', type: 'info', link: '/account-status' })
  expect(rpc.mock.calls[0][1].p_status_notice).toBe(true)
  await filterPushRecipients(rpc, ['applicant'], { user_id: null, type: 'info', link: '/account-status' })
  expect(rpc.mock.calls[1][1].p_status_notice).toBe(false)
})
it('fails closed when recipient admission is unavailable', async () => {
  const rpc = vi.fn(async () => ({ data: null, error: new Error('Database unavailable') }))
  await expect(filterPushRecipients(rpc, ['applicant'], { type: 'info' })).rejects.toThrow('admission')
})

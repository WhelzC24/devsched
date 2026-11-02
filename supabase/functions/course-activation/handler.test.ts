import { expect, it, vi } from 'vitest'
import { createActivationHandler } from './handler'
const payload = { courseId: '10000000-0000-4000-8000-000000000001', entryId: '20000000-0000-4000-8000-000000000001', operationId: '30000000-0000-4000-8000-000000000001' }
const setup = () => {
  const deps = { origin: 'https://example.test', reserve: vi.fn().mockResolvedValue({ status: 'reserved', request_id: 'request', email: 'student@bisu.edu.ph', full_name: 'Student' }), invite: vi.fn().mockResolvedValue(undefined), finish: vi.fn().mockResolvedValue(undefined) }
  return { deps, handle: createActivationHandler(deps) }
}
const request = (body: unknown = payload, token = 'token', origin = 'https://example.test') => new Request('https://api.test/course-activation', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), Origin: origin }, body: JSON.stringify(body) })
it('rejects missing authentication or a foreign origin before reserving or sending', async () => {
  const { deps, handle } = setup()
  expect((await handle(request(payload, ''))).status).toBe(401)
  expect((await handle(request(payload, 'token', 'https://other.test'))).status).toBe(403)
  expect(deps.reserve).not.toHaveBeenCalled(); expect(deps.invite).not.toHaveBeenCalled()
})
it('uses only the authorized server roster email and a fixed activation redirect', async () => {
  const { deps, handle } = setup()
  const response = await handle(request({ ...payload, email: 'attacker@example.test', redirectTo: 'https://attacker.test' }))
  expect(response.status).toBe(200)
  expect(deps.invite).toHaveBeenCalledWith('student@bisu.edu.ph', 'Student', `https://example.test/auth/activate?course=${payload.courseId}`)
  expect(deps.finish).toHaveBeenCalledWith('request', true)
  expect(JSON.stringify(await response.json())).not.toContain('student@bisu.edu.ph')
})
it.each(['existing-account', 'pending'])('does not invite or reset %s', async status => {
  const { deps, handle } = setup(); deps.reserve.mockResolvedValue({ status })
  expect((await handle(request())).status).toBe(200)
  expect(deps.invite).not.toHaveBeenCalled()
})
it('does not send if server authorization fails, and reports mail failure honestly', async () => {
  const { deps, handle } = setup(); deps.reserve.mockRejectedValueOnce(new Error('Denied'))
  expect((await handle(request())).status).toBe(403)
  expect(deps.invite).not.toHaveBeenCalled()
  deps.invite.mockRejectedValueOnce(new Error('Mail unavailable'))
  expect((await handle(request())).status).toBe(503)
  expect(deps.finish).toHaveBeenCalledWith('request', false)
})

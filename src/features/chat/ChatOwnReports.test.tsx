// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
const load = vi.hoisted(() => vi.fn())
vi.mock('./chatService', () => ({ loadOwnChatReports: load }))
import { ChatOwnReports } from './ChatOwnReports'
afterEach(() => { cleanup(); load.mockReset() })
const report = { id: 'case', room_id: 'room', message_id: 'message', reporter_id: 'student', reason: 'Please review', status: 'open', created_at: '2026-10-25T08:00:00Z' }
it('shows the reporter current status and refreshes resolved cases without message snapshots', async () => {
  load.mockResolvedValueOnce([report]).mockResolvedValue([{ ...report, status: 'dismissed' }])
  render(<ChatOwnReports roomId="room" accountId="student" online onAccessCheck={vi.fn()} />)
  expect(await screen.findByText('Open')).toBeTruthy()
  expect(load).toHaveBeenCalledWith('room', 'student', undefined)
  fireEvent.click(screen.getByRole('button', { name: 'Refresh reports' }))
  expect(await screen.findByText('Dismissed')).toBeTruthy()
  expect(screen.queryByRole('button', { name: /resolve|remove/i })).toBeNull()
})
it('keeps older own cases reachable with a paired keyset cursor', async () => {
  const rows = Array.from({ length: 50 }, (_, i) => ({ ...report, id: 'case-' + i }))
  load.mockResolvedValueOnce(rows).mockResolvedValueOnce([{ ...report, id: 'older', reason: 'Old report' }])
  render(<ChatOwnReports roomId="room" accountId="student" online onAccessCheck={vi.fn()} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Older reports' }))
  await waitFor(() => expect(load).toHaveBeenLastCalledWith('room', 'student', { beforeCreatedAt: report.created_at, beforeId: 'case-49' }))
  expect(await screen.findByText('Old report')).toBeTruthy()
})
it('revalidates the loaded report window without dropping older cases', async () => {
  const rows = Array.from({ length: 50 }, (_, i) => ({ ...report, id: 'case-' + i }))
  const old = { ...report, id: 'older', reason: 'Retain old case' }
  load.mockResolvedValueOnce(rows).mockResolvedValueOnce([old]).mockResolvedValueOnce(rows).mockResolvedValueOnce([{ ...old, status: 'reviewed' }])
  render(<ChatOwnReports roomId="room" accountId="student" online onAccessCheck={vi.fn()} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Older reports' }))
  await screen.findByText('Retain old case')
  fireEvent.click(screen.getByRole('button', { name: 'Refresh reports' }))
  expect(await screen.findByText('Reviewed')).toBeTruthy()
  expect(screen.getByText('Retain old case')).toBeTruthy()
})

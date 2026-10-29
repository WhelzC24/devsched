// @vitest-environment jsdom
import { cleanup, fireEvent, render as renderUi, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ history: vi.fn(), online: true }))
vi.mock('../../lib/services', () => ({ announcementsService: { getBroadcastHistory: mock.history } }))
vi.mock('../../hooks/useOnlineStatus', () => ({ default: () => mock.online }))
import AnnouncementsTab from './AnnouncementsTab'
const render = (ui: ReactNode) => renderUi(ui, { wrapper: MemoryRouter })
beforeEach(() => { mock.online = true; mock.history.mockReset() })
afterEach(cleanup)

it('does not report an empty broadcast history when loading fails', async () => {
  mock.history.mockRejectedValue(new TypeError('Failed to fetch'))
  render(<AnnouncementsTab />)
  expect((await screen.findByRole('alert')).textContent).toMatch(/history.*unavailable/i)
  expect(screen.queryByText(/No broadcasts sent yet/)).toBeNull()
})

it('reloads unavailable history after reconnecting and retains a genuine empty state online', async () => {
  mock.online = false
  mock.history.mockRejectedValue(new TypeError('Failed to fetch'))
  const view = render(<AnnouncementsTab />)
  await screen.findByRole('alert')
  mock.online = true
  mock.history.mockResolvedValue([])
  view.rerender(<AnnouncementsTab />)
  await screen.findByText(/No broadcasts sent yet/)
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
})

it('announces the selected broadcast type and preserves its audience through confirmation cancellation',async()=>{
 mock.history.mockResolvedValue([]);render(<AnnouncementsTab/>);
 fireEvent.click(screen.getByRole('button',{name:'New Announcement'}));
 const form=screen.getByRole('dialog',{name:'New Announcement'});
 fireEvent.click(within(form).getByRole('button',{name:'Emergency Alert'}));
 expect(within(form).getByRole('button',{name:'Emergency Alert'}).getAttribute('aria-pressed')).toBe('true');
 fireEvent.change(within(form).getByLabelText('Title'),{target:{value:'Planned notice'}});
 fireEvent.change(within(form).getByLabelText('Message'),{target:{value:'Keep this draft'}});
 fireEvent.change(within(form).getByLabelText('Audience'),{target:{value:'students'}});
 fireEvent.click(within(form).getByRole('button',{name:'Send Now'}));
 const confirmation=screen.getByRole('dialog',{name:'Confirm Broadcast'});
 fireEvent.click(within(confirmation).getByRole('button',{name:'Cancel'}));
 await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Confirm Broadcast'})).toBeNull());
 expect((screen.getByLabelText('Audience') as HTMLSelectElement).value).toBe('students');
 expect((screen.getByLabelText('Message') as HTMLTextAreaElement).value).toBe('Keep this draft');
})

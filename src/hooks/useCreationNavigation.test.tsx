// @vitest-environment jsdom
import { useRef, useState } from 'react'
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useCreatedItemFocus, useCreationNavigation, type CreationContext } from './useCreationNavigation'

function Harness({ account = 'account-a', scope = 'workspace' }: { account?: string; scope?: string }) {
  const { begin, reveal } = useCreationNavigation({ accountId: account, scopeKey: scope })
  useCreatedItemFocus(account)
  const attempt = useRef<CreationContext | null>(null)
  const location = useLocation()
  const navigate = useNavigate()
  const [ready, setReady] = useState(false)
  const [modal, setModal] = useState(false)
  const [version, setVersion] = useState(0)
  return <>
    <output aria-label="Location">{location.pathname}{location.search}</output>
    <output aria-label="Reveal pending">{String(Boolean(location.state?.createdItem))}</output>
    <button onClick={() => { attempt.current = begin() }}>Begin create</button>
    <button onClick={() => attempt.current && reveal(attempt.current, { id: 'new', href: '/result?keep=yes', elementId: 'created-new', label: 'Record' })}>Complete create</button>
    <button onClick={() => navigate('/elsewhere')}>Leave route</button>
    <button onClick={() => setReady(true)}>Render result</button>
    <button onClick={() => setModal(true)}>Open creation dialog</button>
    <button onClick={() => setVersion(value => value + 1)}>Do other work</button>
    {modal && <dialog open aria-label="Creation"><button onClick={() => setModal(false)}>Close creation dialog</button></dialog>}
    {location.pathname === '/result' && <>
      <article id="created-old">Same title</article>
      {ready && <article id="created-new"><h2>Same title</h2><p>Revision {version}</p></article>}
    </>}
  </>
}
const show = () => render(<MemoryRouter><Harness /></MemoryRouter>)
beforeEach(() => { HTMLElement.prototype.scrollIntoView = vi.fn() })
afterEach(cleanup)

it('retains creation ids for a failed request and releases them after confirmed success', () => {
  const { result } = renderHook(() => useCreationNavigation({ accountId: 'a', scopeKey: 'course' }), { wrapper: MemoryRouter })
  const first = result.current.begin('post:unchanged', 2)
  const retry = result.current.begin('post:unchanged', 2)
  expect(retry.ids).toEqual(first.ids)
  expect(retry.ids).toHaveLength(2)
  act(() => result.current.reveal(retry, { id: retry.ids[0], href: '/saved', elementId: 'saved', label: 'Post' }))
  expect(result.current.begin('post:unchanged', 2).ids).not.toEqual(first.ids)
})

it('never reuses pending ids across accounts or workspace scopes', () => {
  const { result, rerender } = renderHook(({ account, scope }) => useCreationNavigation({ accountId: account, scopeKey: scope }), { initialProps: { account: 'a', scope: 'one' }, wrapper: MemoryRouter })
  const first = result.current.begin('post:unchanged')
  rerender({ account: 'b', scope: 'one' })
  const second = result.current.begin('post:unchanged')
  expect(second.ids).not.toEqual(first.ids)
  rerender({ account: 'b', scope: 'two' })
  expect(result.current.begin('post:unchanged').ids).not.toEqual(second.ids)
})

it('navigates to the exact saved destination and waits for the result to render', async () => {
  show()
  fireEvent.click(screen.getByRole('button', { name: 'Begin create' }))
  fireEvent.click(screen.getByRole('button', { name: 'Complete create' }))
  expect(screen.getByLabelText('Location').textContent).toBe('/result?keep=yes')
  expect(document.activeElement?.id).not.toBe('created-old')
  fireEvent.click(screen.getByRole('button', { name: 'Render result' }))
  await waitFor(() => expect(document.activeElement?.id).toBe('created-new'))
  expect(screen.getByLabelText('Reveal pending').textContent).toBe('false')
  expect(document.getElementById('created-new')?.classList.contains('created-item-reveal')).toBe(true)
})

it('waits for the creation dialog to close before focusing the result', async () => {
  show()
  fireEvent.click(screen.getByRole('button', { name: 'Render result' }))
  fireEvent.click(screen.getByRole('button', { name: 'Open creation dialog' }))
  fireEvent.click(screen.getByRole('button', { name: 'Begin create' }))
  fireEvent.click(screen.getByRole('button', { name: 'Complete create' }))
  await act(async () => { await Promise.resolve() })
  expect(document.activeElement?.id).not.toBe('created-new')
  fireEvent.click(screen.getByRole('button', { name: 'Close creation dialog' }))
  await waitFor(() => expect(document.activeElement?.id).toBe('created-new'))
})

it('does not pull the user back when an old create completes after navigation', () => {
  show()
  fireEvent.click(screen.getByRole('button', { name: 'Begin create' }))
  fireEvent.click(screen.getByRole('button', { name: 'Leave route' }))
  fireEvent.click(screen.getByRole('button', { name: 'Complete create' }))
  expect(screen.getByLabelText('Location').textContent).toBe('/elsewhere')
})

it('drops a create completion after the account changes', () => {
  const view = show()
  fireEvent.click(screen.getByRole('button', { name: 'Begin create' }))
  view.rerender(<MemoryRouter><Harness account="account-b" /></MemoryRouter>)
  fireEvent.click(screen.getByRole('button', { name: 'Complete create' }))
  expect(screen.getByLabelText('Location').textContent).toBe('/')
})

it('does not repeat focus when refreshed data updates the created item', async () => {
  show()
  fireEvent.click(screen.getByRole('button', { name: 'Render result' }))
  fireEvent.click(screen.getByRole('button', { name: 'Begin create' }))
  fireEvent.click(screen.getByRole('button', { name: 'Complete create' }))
  await waitFor(() => expect(document.activeElement?.id).toBe('created-new'))
  const other = screen.getByRole('button', { name: 'Do other work' })
  other.focus()
  fireEvent.click(other)
  await screen.findByText('Revision 1')
  expect(document.activeElement).toBe(other)
})

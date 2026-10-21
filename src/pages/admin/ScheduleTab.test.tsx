// @vitest-environment jsdom
import { createRef } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import ScheduleTab from './ScheduleTab'

afterEach(cleanup)

it('disables CSV imports while offline', () => {
  const onFileDropped = vi.fn()
  render(
    <ScheduleTab
      uploadDrag={false}
      setUploadDrag={vi.fn()}
      fileInputRef={createRef<HTMLInputElement>()}
      onFileSelected={vi.fn()}
      onFileDropped={onFileDropped}
      onDownloadTemplate={vi.fn()}
      importing={false}
      importResult={null}
      recentEvents={[]}
      isOnline={false}
      eventsStatus="unavailable"
      eventsError={null}
      onRefreshEvents={vi.fn()}
    />,
  )

  const button = screen.getByRole('button', { name: 'Choose CSV File to Upload' })
  expect((button as HTMLButtonElement).disabled).toBe(true)
  expect(button.getAttribute('title')).toBe('Requires an internet connection to import a schedule.')
  expect((screen.getByLabelText('Schedule CSV file') as HTMLInputElement).disabled).toBe(true)

  fireEvent.drop(screen.getByText('Drop your schedule CSV here'), {
    dataTransfer: { files: [new File(['Title'], 'schedule.csv', { type: 'text/csv' })] },
  })
  expect(onFileDropped).not.toHaveBeenCalled()
})

it.each(['loading', 'unavailable', 'saved'] as const)('does not claim the database is empty while event data is %s', status => {
  render(<ScheduleTab uploadDrag={false} setUploadDrag={vi.fn()} fileInputRef={createRef<HTMLInputElement>()}
    onFileSelected={vi.fn()} onFileDropped={vi.fn()} onDownloadTemplate={vi.fn()} importing={false}
    importResult={null} recentEvents={[]} isOnline={false}
    eventsStatus={status} eventsError={null} onRefreshEvents={vi.fn()} />)
  expect(screen.queryByText(/No institutional events yet/)).toBeNull()
  expect(screen.getByText(status === 'loading' ? /Loading recent events/ : status === 'saved' ? /No events in the saved list/ : /Recent events are unavailable/)).toBeTruthy()
})

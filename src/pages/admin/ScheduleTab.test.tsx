// @vitest-environment jsdom
import { createRef } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import ScheduleTab from './ScheduleTab'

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

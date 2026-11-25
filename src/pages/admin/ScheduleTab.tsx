import '../../features/academic-calendar/academic-calendar.css'
import { AlertCircle, CalendarDays, CheckCircle2, Upload, Loader2 } from 'lucide-react'
import { Card } from '@/components/base/card/card'
import { Button } from '@/components/base/buttons/button'
import { Pill } from '@/components/base/badges/pill'
import type { ImportedScheduleEvent, ImportResult } from '../AdminDashboard'
import type { RecentInstitutionalEvent, RecentEventsStatus } from '../../hooks/useAdminRecentEvents'

interface ScheduleTabProps {
  uploadDrag: boolean
  setUploadDrag: (v: boolean) => void
  fileInputRef: React.RefObject<HTMLInputElement | null>
  onFileSelected: (e: React.ChangeEvent<HTMLInputElement>) => void
  onFileDropped: (file: File) => void
  onDownloadTemplate: () => void
  importing: boolean
  isOnline: boolean
  importResult: ImportResult | null
  recentEvents: RecentInstitutionalEvent[] | undefined
  eventsStatus: RecentEventsStatus
  eventsError: Error | null
  onRefreshEvents: () => unknown
  onViewImported?: (event: ImportedScheduleEvent) => void
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  })
}

export default function ScheduleTab({
  uploadDrag,
  setUploadDrag,
  fileInputRef,
  onFileSelected,
  onFileDropped,
  onDownloadTemplate,
  importing,
  isOnline,
  importResult,
  recentEvents,
  eventsStatus,
  eventsError,
  onRefreshEvents,
  onViewImported,
}: ScheduleTabProps) {
  const canImport = isOnline && !importing

  return (
    <div data-ds-ui="" className="ds-schedule tw:flex tw:flex-col tw:gap-6">
      {/* Bulk Upload Section */}
      <Card>
        <div className="tw:mb-6 tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3">
          <h3 className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>Bulk Schedule Upload</h3>
          <Button color="secondary" size="sm" onClick={onDownloadTemplate}>
            Download Template
          </Button>
        </div>
        <div
          className="tw:relative tw:flex tw:flex-col tw:items-center tw:justify-center tw:rounded-lg tw:border tw:border-2 tw:border-dashed tw:p-4 tw:sm:p-6"
          style={{
            borderColor: uploadDrag ? 'var(--primary)' : 'color-mix(in srgb, var(--border) 50%, transparent)',
            backgroundColor: uploadDrag ? 'color-mix(in srgb, var(--primary) 5%, transparent)' : 'color-mix(in srgb, var(--muted) 20%, transparent)',
          }}
          onDragEnter={() => { if (canImport) setUploadDrag(true) }}
          onDragLeave={() => { if (canImport) setUploadDrag(false) }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            if (!canImport) return
            setUploadDrag(false)
            const file = e.dataTransfer.files?.[0]
            if (file) onFileDropped(file)
          }}
        >
          <label htmlFor="schedule-csv-input" className="tw:sr-only">Schedule CSV file</label>
          <input
            id="schedule-csv-input"
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="tw:hidden"
            onChange={onFileSelected}
            disabled={!canImport}
          />
          <div className="tw:flex tw:items-center tw:justify-center tw:rounded-lg tw:bg-secondary tw:mb-6" style={{ width: 56, height: 56 }}>
            <Upload size={24} className="tw:text-primary" />
          </div>
          <p className="tw:text-sm tw:font-medium tw:mb-1" style={{ color: 'var(--foreground)' }}>Drop your schedule CSV here</p>
          <p className="tw:text-center tw:mb-6" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)', maxWidth: '20rem' }}>
            Columns: Title, Type, Date (YYYY-MM-DD), Start Time, End Time, Location, Description. Imported events appear on every user&apos;s Institutional Calendar.
          </p>
          {!isOnline && <p className="tw:text-sm tw:text-center tw:text-muted-foreground tw:mb-4" role="status">An internet connection is required to import a schedule.</p>}
          <div className="tw:flex tw:gap-2 tw:mb-6">
            <Pill color="coral" size="sm" uppercase>CSV</Pill>
          </div>
          <Button
            color="primary"
            size="sm"
            iconLeading={importing ? Loader2 : Upload}
            onClick={() => fileInputRef.current?.click()}
            isDisabled={!canImport}
            title={!isOnline ? 'Requires an internet connection to import a schedule.' : undefined}
          >
            {importing ? 'Importing…' : 'Choose CSV File to Upload'}
          </Button>
        </div>

        {/* Import result */}
        {importResult && (
          <div id="schedule-import-result" tabIndex={-1} className="tw:mt-6 tw:rounded-lg tw:border tw:p-4" style={{ borderColor: 'var(--border)' }} role="status" aria-live="polite">
            <div className="tw:flex tw:items-center tw:gap-2 tw:mb-2">
              {importResult.imported > 0
                ? <CheckCircle2 size={16} className="tw:text-success-foreground tw:shrink-0" />
                : <AlertCircle size={16} className="tw:text-warning-foreground tw:shrink-0" />}
              <span className="tw:text-sm tw:font-semibold" style={{ color: 'var(--foreground)' }}>
                {importResult.fileName}: {importResult.imported} imported, {importResult.errors.length} skipped
              </span>
            </div>
            {importResult.errors.length > 0 && (
              <ul className="tw:mb-0 tw:pl-6">
                {importResult.errors.map((err, i) => (
                  <li key={i} style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>{err}</li>
                ))}
              </ul>
            )}
            {importResult.refreshError && <p role="alert" className="tw:text-sm tw:mb-0">{importResult.refreshError}</p>}
            {onViewImported && Boolean(importResult.createdEvents?.length) && <ul className="tw:mt-2 tw:mb-0 tw:pl-6">
              {importResult.createdEvents!.map(event => <li key={event.id}><button type="button" className="ds-calendar-action tw:p-0 tw:text-sm tw:text-left" onClick={() => onViewImported(event)}>{event.title} - {formatDate(event.date)}</button></li>)}
            </ul>}
          </div>
        )}
      </Card>

      {/* Recently Added Events */}
      <div className="ds-calendar-grid ds-calendar-gap-4">
        <div className="ds-calendar-full">
        <Card>
          <h3 className="tw:text-sm tw:font-semibold tw:mb-6" style={{ color: 'var(--foreground)' }}>Recently Added Events</h3>
          {eventsStatus === 'loading' && <p role="status">Loading recent events...</p>}
          {eventsStatus === 'unavailable' && <p role="status">Recent events are unavailable. {isOnline ? 'Try loading the list again.' : 'Reconnect to load the list.'}</p>}
          {eventsStatus === 'saved' && <p role="status" className="tw:text-sm tw:text-muted-foreground">Showing saved recent events. {isOnline ? 'The latest list is being refreshed or is temporarily unavailable.' : 'Reconnect for the latest list.'}</p>}
          {(eventsError || eventsStatus === 'unavailable' || eventsStatus === 'saved') && isOnline && <Button color="tertiary" size="sm" onClick={() => { void onRefreshEvents() }}>Refresh recent events</Button>}
          {recentEvents?.length === 0 && eventsStatus === 'saved' && <p>No events in the saved list.</p>}
          {recentEvents?.length === 0 && eventsStatus === 'fresh' ? (
            <div className="tw:border tw:border-dashed tw:rounded-lg tw:p-6 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
              <CalendarDays size={24} className="tw:block mx-auto tw:mb-2" style={{ color: 'var(--muted-foreground)', opacity: 0.5 }} aria-hidden="true" />
              <p className="tw:mb-4" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>No institutional events yet. Upload a CSV to publish them to every calendar.</p>
              <Button color="tertiary" size="sm" iconLeading={Upload} onClick={() => fileInputRef.current?.click()} isDisabled={!canImport} title={!isOnline ? 'Requires an internet connection to import a schedule.' : undefined}>
                Choose CSV File
              </Button>
            </div>
          ) : (
            <div className="tw:flex tw:flex-col tw:gap-2">
              {recentEvents?.map((ev) => (
                <div
                  key={ev.id}
                  className="tw:flex tw:items-center tw:gap-4 tw:px-4 tw:py-4 tw:rounded-md"
                >
                  <CalendarDays size={20} className="tw:shrink-0" style={{ color: 'var(--muted-foreground)' }} />
                  <div className="tw:grow" style={{ minWidth: 0 }}>
                    <span className="tw:text-sm tw:font-medium" style={{ color: 'var(--foreground)' }}>{ev.title}</span>
                    <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-3 tw:mt-1">
                      <span style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{formatDate(ev.event_date)}</span>
                      {ev.created_at && (
                        <span style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>Added {formatDateTime(ev.created_at)}</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
        </div>
      </div>
    </div>
  )
}

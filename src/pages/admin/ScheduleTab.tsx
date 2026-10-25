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
    <div className="d-flex flex-column gap-4">
      {/* Bulk Upload Section */}
      <Card>
        <div className="d-flex align-items-center justify-content-between mb-4">
          <h3 className="small fw-bold mb-0" style={{ color: 'var(--color-deep-50)' }}>Bulk Schedule Upload</h3>
          <Button color="tertiary" size="sm" onClick={onDownloadTemplate}>
            Download Template
          </Button>
        </div>
        <div
          className="position-relative d-flex flex-column align-items-center justify-content-center rounded-3 border border-2 border-dashed p-5"
          style={{
            borderColor: uploadDrag ? 'var(--color-accent)' : 'color-mix(in srgb, var(--color-border-warm) 50%, transparent)',
            backgroundColor: uploadDrag ? 'color-mix(in srgb, var(--color-accent) 5%, transparent)' : 'color-mix(in srgb, var(--color-surface-warm) 20%, transparent)',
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
          <label htmlFor="schedule-csv-input" className="visually-hidden">Schedule CSV file</label>
          <input
            id="schedule-csv-input"
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="d-none"
            onChange={onFileSelected}
            disabled={!canImport}
          />
          <div className="d-flex align-items-center justify-content-center rounded-3 bg-primary-subtle mb-4" style={{ width: 56, height: 56 }}>
            <Upload size={24} className="text-primary" />
          </div>
          <p className="small fw-medium mb-1" style={{ color: 'var(--color-deep-50)' }}>Drop your schedule CSV here</p>
          <p className="text-center mb-4" style={{ fontSize: '11px', color: 'var(--color-deep-400)', maxWidth: '20rem' }}>
            Columns: Title, Type, Date (YYYY-MM-DD), Start Time, End Time, Location, Description. Imported events appear on every user&apos;s Institutional Calendar.
          </p>
          {!isOnline && <p className="small text-center text-secondary mb-3" role="status">An internet connection is required to import a schedule.</p>}
          <div className="d-flex gap-2 mb-4">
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
          <div id="schedule-import-result" tabIndex={-1} className="mt-4 rounded-3 border p-3" style={{ borderColor: 'var(--color-border-cream)' }} role="status" aria-live="polite">
            <div className="d-flex align-items-center gap-2 mb-2">
              {importResult.imported > 0
                ? <CheckCircle2 size={16} className="text-success flex-shrink-0" />
                : <AlertCircle size={16} className="text-warning flex-shrink-0" />}
              <span className="small fw-bold" style={{ color: 'var(--color-deep-50)' }}>
                {importResult.fileName}: {importResult.imported} imported, {importResult.errors.length} skipped
              </span>
            </div>
            {importResult.errors.length > 0 && (
              <ul className="mb-0 ps-4">
                {importResult.errors.map((err, i) => (
                  <li key={i} style={{ fontSize: '11px', color: 'var(--color-deep-400)' }}>{err}</li>
                ))}
              </ul>
            )}
            {importResult.refreshError && <p role="alert" className="small mb-0">{importResult.refreshError}</p>}
            {onViewImported && Boolean(importResult.createdEvents?.length) && <ul className="mt-2 mb-0 ps-4">
              {importResult.createdEvents!.map(event => <li key={event.id}><button type="button" className="btn btn-link p-0 small text-start" onClick={() => onViewImported(event)}>{event.title} - {formatDate(event.date)}</button></li>)}
            </ul>}
          </div>
        )}
      </Card>

      {/* Recently Added Events */}
      <div className="row g-4">
        <div className="col-12">
        <Card>
          <h3 className="small fw-bold mb-4" style={{ color: 'var(--color-deep-50)' }}>Recently Added Events</h3>
          {eventsStatus === 'loading' && <p role="status">Loading recent events...</p>}
          {eventsStatus === 'unavailable' && <p role="status">Recent events are unavailable. {isOnline ? 'Try loading the list again.' : 'Reconnect to load the list.'}</p>}
          {eventsStatus === 'saved' && <p role="status" className="small text-secondary">Showing saved recent events. {isOnline ? 'The latest list is being refreshed or is temporarily unavailable.' : 'Reconnect for the latest list.'}</p>}
          {(eventsError || eventsStatus === 'unavailable' || eventsStatus === 'saved') && isOnline && <Button color="tertiary" size="sm" onClick={() => { void onRefreshEvents() }}>Refresh recent events</Button>}
          {recentEvents?.length === 0 && eventsStatus === 'saved' && <p>No events in the saved list.</p>}
          {recentEvents?.length === 0 && eventsStatus === 'fresh' ? (
            <div className="border border-dashed rounded-3 p-4 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}>
              <CalendarDays size={24} className="d-block mx-auto mb-2" style={{ color: 'var(--color-deep-400)', opacity: 0.5 }} aria-hidden="true" />
              <p className="mb-3" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-400)' }}>No institutional events yet. Upload a CSV to publish them to every calendar.</p>
              <Button color="tertiary" size="sm" iconLeading={Upload} onClick={() => fileInputRef.current?.click()} isDisabled={!canImport} title={!isOnline ? 'Requires an internet connection to import a schedule.' : undefined}>
                Choose CSV File
              </Button>
            </div>
          ) : (
            <div className="d-flex flex-column gap-2">
              {recentEvents?.map((ev) => (
                <div
                  key={ev.id}
                  className="d-flex align-items-center gap-3 px-3 py-3 rounded-2"
                >
                  <CalendarDays size={20} className="flex-shrink-0" style={{ color: 'var(--color-deep-400)' }} />
                  <div className="flex-grow-1" style={{ minWidth: 0 }}>
                    <span className="small fw-medium" style={{ color: 'var(--color-deep-50)' }}>{ev.title}</span>
                    <div className="d-flex align-items-center gap-3 mt-1">
                      <span style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>{formatDate(ev.event_date)}</span>
                      {ev.created_at && (
                        <span style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>Added {formatDateTime(ev.created_at)}</span>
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

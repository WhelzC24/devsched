import { AlertCircle, CalendarDays, CheckCircle2, Upload, Loader2 } from 'lucide-react'
import { Card } from '@/components/base/card/card'
import { Button } from '@/components/base/buttons/button'
import { Pill } from '@/components/base/badges/pill'
import type { ImportResult } from '../AdminDashboard'

interface ScheduleTabProps {
  uploadDrag: boolean
  setUploadDrag: (v: boolean) => void
  fileInputRef: React.RefObject<HTMLInputElement | null>
  onFileSelected: (e: React.ChangeEvent<HTMLInputElement>) => void
  onFileDropped: (file: File) => void
  onDownloadTemplate: () => void
  importing: boolean
  importResult: ImportResult | null
  recentEvents: Array<{
    id: string
    title: string
    event_date: string
    created_at: string | null
  }>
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
  importResult,
  recentEvents,
}: ScheduleTabProps) {
  return (
    <div className="space-y-5">
      {/* Bulk Upload Section */}
      <Card>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-deep-50">Bulk Schedule Upload</h3>
          <Button color="tertiary" size="sm" onClick={onDownloadTemplate}>
            Download Template
          </Button>
        </div>
        <div
          className={`relative flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 transition-all ${
            uploadDrag ? 'border-accent bg-accent/5' : 'border-border-warm/50 hover:border-deep-400 bg-surface-warm/20'
          }`}
          onDragEnter={() => setUploadDrag(true)}
          onDragLeave={() => setUploadDrag(false)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            setUploadDrag(false)
            const file = e.dataTransfer.files?.[0]
            if (file) onFileDropped(file)
          }}
        >
          <label htmlFor="schedule-csv-input" className="sr-only">Schedule CSV file</label>
          <input
            id="schedule-csv-input"
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={onFileSelected}
          />
          <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-accent/10 mb-4">
            <Upload className="h-6 w-6 text-accent" />
          </div>
          <p className="text-sm font-medium text-deep-50 mb-1">Drop your schedule CSV here</p>
          <p className="text-[11px] text-deep-400 text-center max-w-xs mb-4">
            Columns: Title, Type, Date (YYYY-MM-DD), Start Time, End Time, Location, Description. Imported events appear on every user&apos;s Institutional Calendar.
          </p>
          <div className="flex gap-2 mb-4">
            <Pill color="coral" size="sm" uppercase>CSV</Pill>
          </div>
          <Button
            color="primary"
            size="sm"
            iconLeading={importing ? Loader2 : Upload}
            onClick={() => fileInputRef.current?.click()}
            isDisabled={importing}
          >
            {importing ? 'Importing…' : 'Choose CSV File to Upload'}
          </Button>
        </div>

        {/* Import result */}
        {importResult && (
          <div className="mt-4 rounded-lg border border-border-cream p-4" role="status" aria-live="polite">
            <div className="flex items-center gap-2 mb-2">
              {importResult.imported > 0
                ? <CheckCircle2 className="h-4 w-4 text-emerald shrink-0" />
                : <AlertCircle className="h-4 w-4 text-amber shrink-0" />}
              <span className="text-xs font-bold text-deep-50">
                {importResult.fileName}: {importResult.imported} imported, {importResult.errors.length} skipped
              </span>
            </div>
            {importResult.errors.length > 0 && (
              <ul className="space-y-1 pl-6 list-disc">
                {importResult.errors.map((err, i) => (
                  <li key={i} className="text-[11px] text-deep-400">{err}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Card>

      {/* Recently Added Events */}
      <div className="grid grid-cols-1 gap-5">
        <Card>
          <h3 className="text-sm font-bold text-deep-50 mb-4">Recently Added Events</h3>
          {recentEvents.length === 0 ? (
            <div className="rounded-lg border-2 border-dashed border-border-warm px-4 py-8 text-center">
              <CalendarDays className="mx-auto mb-2 h-6 w-6 text-deep-400/50" />
              <p className="text-xs text-deep-400">No institutional events yet. Upload a CSV to add them.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {recentEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center gap-3 px-3 py-3 rounded-md hover:bg-surface-warm/50 transition-colors"
                >
                  <CalendarDays className="h-5 w-5 text-deep-400 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-medium text-deep-50">{ev.title}</span>
                    <div className="flex items-center gap-3 mt-0.5">
                      <span className="text-[10px] text-deep-400">{formatDate(ev.event_date)}</span>
                      {ev.created_at && (
                        <span className="text-[10px] text-deep-400">Added {formatDateTime(ev.created_at)}</span>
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
  )
}

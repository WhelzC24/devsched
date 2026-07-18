import { FileText, Upload, Download, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

interface ScheduleTabProps {
  uploadDrag: boolean
  setUploadDrag: (v: boolean) => void
  fileInputRef: React.RefObject<HTMLInputElement | null>
  onFileSelected: (e: React.ChangeEvent<HTMLInputElement>) => void
  onDownloadTemplate: () => void
  recentUploads: Array<{
    file: string
    events: string
    deployed: string
    status: string
    statusColor: string
    statusBg: string
  }>
}

export default function ScheduleTab({
  uploadDrag,
  setUploadDrag,
  fileInputRef,
  onFileSelected,
  onDownloadTemplate,
  recentUploads,
}: ScheduleTabProps) {
  return (
    <div className="space-y-5">
      {/* Bulk Upload Section */}
      <div className="glass-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-deep-50">Bulk Schedule Upload</h3>
          <button onClick={onDownloadTemplate} className="text-xs text-accent-light hover:text-accent font-medium">
            Download Template
          </button>
        </div>
        <div
          className={`relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 transition-all cursor-pointer ${
            uploadDrag ? 'border-accent bg-accent/5' : 'border-border-warm/50 hover:border-deep-400 bg-surface-warm/20'
          }`}
          onDragEnter={() => setUploadDrag(true)}
          onDragLeave={() => setUploadDrag(false)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            setUploadDrag(false)
            toast.success('File accepted — schedule being parsed...')
          }}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.json,.xlsx"
            className="hidden"
            onChange={onFileSelected}
          />
          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-surface-warm/50 mb-4">
            <Upload className="h-6 w-6 text-accent" />
          </div>
          <p className="text-sm font-medium text-deep-50 mb-1">Drop your schedule file here</p>
          <p className="text-[11px] text-deep-400 text-center max-w-xs mb-4">
            Supports structured CSV or JSON — auto-deploys to all affected student & instructor calendars
          </p>
          <div className="flex gap-2 mb-4">
            {['CSV', 'JSON', 'XLSX'].map((fmt) => (
              <span
                key={fmt}
                className="tag-pill text-[9px] bg-accent/10 text-accent-light border border-accent/20"
              >
                {fmt}
              </span>
            ))}
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation()
              fileInputRef.current?.click()
            }}
            className="btn btn-primary text-xs py-2.5 px-6"
          >
            <Upload className="h-3.5 w-3.5" />
            Choose File to Upload
          </button>
        </div>
      </div>

      {/* Upload History + Templates */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="glass-card p-5">
          <h3 className="text-sm font-bold text-deep-50 mb-4">Upload History</h3>
          <div className="space-y-2">
            {recentUploads.map((upload, i) => (
              <div
                key={i}
                className="flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-accent/2 transition-colors"
              >
                <FileText className="h-5 w-5 text-deep-400 shrink-0" />
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-medium text-deep-50">{upload.file}</span>
                  <div className="flex items-center gap-3 mt-0.5">
                    <span className="text-[10px] text-deep-400">{upload.events}</span>
                    {upload.deployed && (
                      <span className="text-[10px] text-deep-400">Deployed {upload.deployed}</span>
                    )}
                  </div>
                </div>
                <span className={`tag-pill text-[9px] ${upload.statusBg} ${upload.statusColor}`}>
                  {upload.status === 'Processing...' && (
                    <Loader2 className="h-3 w-3 animate-spin inline mr-1" />
                  )}
                  {upload.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card p-5">
          <h3 className="text-sm font-bold text-deep-50 mb-4">Schedule Templates</h3>
          <div className="space-y-3">
            {[
              {
                name: 'Class Schedule Template',
                desc: 'Standard CSV format for class schedules',
                format: 'CSV',
              },
              {
                name: 'Exam Schedule Template',
                desc: 'JSON format with date, time, room fields',
                format: 'JSON',
              },
              {
                name: 'Holiday Calendar Template',
                desc: 'Quick CSV for one-off events',
                format: 'CSV',
              },
            ].map((tpl, i) => (
              <div
                key={i}
                className="flex items-center justify-between p-3 rounded-lg bg-surface-warm/20 hover:bg-surface-warm/40 transition-colors"
              >
                <div>
                  <div className="text-xs font-medium text-deep-50">{tpl.name}</div>
                  <div className="text-[10px] text-deep-400 mt-0.5">{tpl.desc}</div>
                </div>
                <button onClick={onDownloadTemplate} className="btn btn-ghost text-[10px] py-1.5 px-3">
                  <Download className="h-3 w-3" />
                  {tpl.format}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

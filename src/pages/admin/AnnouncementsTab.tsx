import { useState, useEffect } from 'react'
import { Megaphone, Send, AlertTriangle, CalendarDays, Info, Bell, Users, X } from 'lucide-react'
import { toast } from 'sonner'
import { announcementsService } from '../../lib/services'

/* ─── Types ─────────────────────────────────── */
interface Announcement {
  id: string
  type: 'emergency' | 'schedule_change' | 'announcement' | 'holiday'
  title: string
  message: string
  audience: 'all' | 'students' | 'instructors'
  sentAt: string
  status: 'sent' | 'scheduled' | 'draft'
}

const TYPE_CONFIG: Record<string, { icon: any; color: string }> = {
  emergency: { icon: AlertTriangle, color: 'text-rose bg-rose-500/10 border-rose-500/20' },
  schedule_change: { icon: CalendarDays, color: 'text-amber bg-amber-500/10 border-amber-500/20' },
  announcement: { icon: Megaphone, color: 'text-accent-light bg-accent-light/10 border-accent-light/20' },
  holiday: { icon: Info, color: 'text-emerald bg-emerald-500/10 border-emerald-500/20' },
}

function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-2xl border border-border-cream bg-surface shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-border-cream px-5 py-4 sticky top-0 bg-surface z-10">
          <h3 className="text-sm font-bold text-deep-50">{title}</h3>
          <button onClick={onClose} className="p-1 rounded-lg text-deep-400 hover:text-deep-100 hover:bg-surface-warm transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  )
}

export default function AnnouncementsTab() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)
  const [showNewModal, setShowNewModal] = useState(false)
  const [type, setType] = useState<'emergency' | 'schedule_change' | 'announcement' | 'holiday'>('announcement')
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [audience, setAudience] = useState<'all' | 'students' | 'instructors'>('all')
  const [scheduleDate, setScheduleDate] = useState('')
  const [showConfirm, setShowConfirm] = useState(false)
  const [sending, setSending] = useState(false)

  // Load broadcast history from DB on mount
  useEffect(() => {
    let cancelled = false
    setLoading(true)

    announcementsService.getBroadcastHistory()
      .then((records) => {
        if (cancelled) return
        const mapped: Announcement[] = records.map((r) => ({
          id: r.id,
          type: (['emergency', 'schedule_change', 'announcement', 'holiday'].includes(r.type)
            ? r.type
            : 'announcement') as Announcement['type'],
          title: r.title,
          message: r.message,
          audience: (r.audience === 'students' || r.audience === 'instructors' ? r.audience : 'all') as Announcement['audience'],
          sentAt: new Date(r.created_at).toLocaleString('en-US', {
            month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit',
          }),
          status: 'sent',
        }))
        setAnnouncements(mapped)
      })
      .catch(() => {
        // Silently degrade — the UI shows empty state
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => { cancelled = true }
  }, [])

  function handleSend() {
    if (!title.trim() || !message.trim()) return toast.error('Please fill in all required fields')
    setShowConfirm(true)
  }

  async function confirmSend() {
    setSending(true)
    try {
      await announcementsService.sendBroadcast({
        type,
        title: title.trim(),
        message: message.trim(),
        audience,
      })

      toast.success('Announcement sent', { description: `"${title}" — ${audience === 'all' ? 'All users' : audience} notified.` })
      setShowNewModal(false)
      setShowConfirm(false)
      setTitle('')
      setMessage('')
      setType('announcement')
      setAudience('all')
      setScheduleDate('')

      // Refresh the broadcast history list
      const records = await announcementsService.getBroadcastHistory()
      const mapped: Announcement[] = records.map((r) => ({
        id: r.id,
        type: (['emergency', 'schedule_change', 'announcement', 'holiday'].includes(r.type)
          ? r.type
          : 'announcement') as Announcement['type'],
        title: r.title,
        message: r.message,
        audience: (r.audience === 'students' || r.audience === 'instructors' ? r.audience : 'all') as Announcement['audience'],
        sentAt: new Date(r.created_at).toLocaleString('en-US', {
          month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit',
        }),
        status: 'sent',
      }))
      setAnnouncements(mapped)
    } catch (err: any) {
      toast.error('Failed to send announcement', { description: err?.message || 'Unknown error' })
    } finally {
      setSending(false)
    }
  }

  const typeColors: Record<string, string> = {
    emergency: 'bg-rose-500/10 text-rose border-rose-500/20',
    schedule_change: 'bg-amber-500/10 text-amber border-amber-500/20',
    announcement: 'bg-accent-light/10 text-accent-light border-accent-light/20',
    holiday: 'bg-emerald-500/10 text-emerald border-emerald-500/20',
  }

  const typeLabels: Record<string, string> = {
    emergency: 'Emergency',
    schedule_change: 'Schedule Change',
    announcement: 'Announcement',
    holiday: 'Holiday',
  }

  const audienceLabels: Record<string, string> = {
    all: 'All Users',
    students: 'Students Only',
    instructors: 'Instructors Only',
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-deep-400">
          Push notifications, alerts, and holiday announcements to users
        </p>
        <button
          onClick={() => setShowNewModal(true)}
          className="btn btn-primary text-xs py-2 px-4"
        >
          <Megaphone className="h-3.5 w-3.5" />
          New Announcement
        </button>
      </div>

      {/* Quick compose cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { type: 'emergency', label: 'Emergency Alert', icon: AlertTriangle },
          { type: 'holiday', label: 'Holiday Notice', icon: Info },
          { type: 'schedule_change', label: 'Schedule Change', icon: CalendarDays },
          { type: 'announcement', label: 'General Notice', icon: Megaphone },
        ].map((btn) => (
          <button
            key={btn.type}
            onClick={() => { setType(btn.type as any); setShowNewModal(true) }}
            className={`stat-card flex flex-col items-center gap-2 py-5 ${TYPE_CONFIG[btn.type].color}`}
          >
            <btn.icon className="h-5 w-5" />
            <span className="text-xs font-medium">{btn.label}</span>
          </button>
        ))}
      </div>

      {/* Announcement history */}
      <div className="glass-card p-5">
        <h3 className="text-sm font-bold text-deep-50 mb-4 flex items-center gap-2">
          <Bell className="h-4 w-4 text-deep-400" />
          Broadcast History
        </h3>

        {loading ? (
          <p className="text-xs text-deep-400 py-8 text-center">Loading broadcast history...</p>
        ) : announcements.length === 0 ? (
          <p className="text-xs text-deep-400 py-8 text-center">No broadcasts sent yet.</p>
        ) : (
          <div className="space-y-2">
            {announcements.map((a) => {
              const cfg = TYPE_CONFIG[a.type]
              const Icon = cfg.icon
              return (
                <div key={a.id} className="flex items-start gap-4 p-4 rounded-lg bg-surface-warm/30 hover:bg-surface-warm/50 transition-colors">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${cfg.color}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                       <span className="text-sm font-semibold text-deep-100">{a.title}</span>
                      <span className={`tag-pill text-[8px] ${typeColors[a.type]}`}>
                        {typeLabels[a.type]}
                      </span>
                    </div>
                    <p className="text-[11px] text-deep-300 line-clamp-2">{a.message}</p>
                    <div className="flex items-center gap-3 mt-1.5">
                      <span className="text-[9px] text-deep-400">
                        <Users className="h-3 w-3 inline mr-0.5" />
                        {audienceLabels[a.audience]}
                      </span>
                      <span className="text-[9px] text-deep-500">{a.sentAt}</span>
                      <span className="tag-pill text-[8px] bg-emerald-500/10 text-emerald border border-emerald-500/20">
                        {a.status === 'sent' ? 'Sent' : a.status === 'scheduled' ? 'Scheduled' : 'Draft'}
                      </span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* New Announcement Modal */}
      <Modal open={showNewModal} onClose={() => setShowNewModal(false)} title="New Announcement">
        <div className="space-y-4">
          <div>
            <label className="text-[11px] font-semibold text-deep-300 uppercase tracking-wider">Type</label>
            <div className="grid grid-cols-2 gap-2 mt-1.5">
              {Object.entries(typeLabels).map(([key, label]) => {
                const cfg = TYPE_CONFIG[key]
                const Ico = cfg.icon
                return (
                  <button
                    key={key}
                    onClick={() => setType(key as any)}
                    className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-medium transition-all border ${
                      type === key
                        ? cfg.color + ' ring-1 ring-inset ring-white/10'
                        : 'bg-deep-400/15 border-deep-500/40 text-deep-300 hover:border-deep-400'
                    }`}
                  >
                    <Ico className="h-4 w-4" />
                    {label}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-deep-300 uppercase tracking-wider">Title</label>
            <input
              className="input-field mt-1.5 w-full text-xs py-2"
              placeholder="e.g., Schedule Update for Midterm Week"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-deep-300 uppercase tracking-wider">Message</label>
            <textarea
              className="input-field mt-1.5 w-full text-xs py-2 min-h-[80px]"
              placeholder="Type your announcement..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-deep-300 uppercase tracking-wider">Audience</label>
              <select
                className="input-field mt-1.5 w-full text-xs py-2"
                value={audience}
                onChange={(e) => setAudience(e.target.value as any)}
              >
                <option value="all">All Users</option>
                <option value="students">Students Only</option>
                <option value="instructors">Instructors Only</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-deep-300 uppercase tracking-wider">Schedule (optional)</label>
              <input
                type="datetime-local"
                className="input-field mt-1.5 w-full text-xs py-2"
                value={scheduleDate}
                onChange={(e) => setScheduleDate(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setShowNewModal(false)} className="btn btn-ghost text-xs py-2 px-4">Cancel</button>
            <button onClick={handleSend} disabled={sending} className="btn btn-primary text-xs py-2 px-4">
              <Send className="h-3.5 w-3.5" />
              {scheduleDate ? 'Schedule Broadcast' : 'Send Now'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Confirm modal */}
      <Modal open={showConfirm} onClose={() => setShowConfirm(false)} title="Confirm Broadcast">
        <div className="space-y-4">
          <p className="text-xs text-deep-200">
            Send <span className="text-deep-100 font-medium">"{title}"</span> to{' '}
            {audience === 'all' ? 'all users' : audience}?
            {type === 'emergency' && (
              <span className="block mt-2 text-rose font-medium">⚠ This is marked as an emergency alert.</span>
            )}
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setShowConfirm(false)} className="btn btn-ghost text-xs py-2 px-4">Cancel</button>
            <button onClick={confirmSend} disabled={sending} className="btn btn-primary text-xs py-2 px-4">
              {sending ? 'Sending...' : <><Send className="h-3.5 w-3.5" /> Send Broadcast</>}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

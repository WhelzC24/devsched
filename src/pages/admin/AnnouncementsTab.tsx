import { useEffect, useId, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useCreationNavigation } from '../../hooks/useCreationNavigation'
import { Megaphone, Send, AlertTriangle, CalendarDays, Info, Bell, Users, X, type LucideIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Card } from '@/components/base/card/card'
import { Button } from '@/components/base/buttons/button'
import { Pill, type PillColor } from '@/components/base/badges/pill'
import { Input } from '@/components/base/input/input'
import { Textarea } from '@/components/base/textarea/textarea'
import { Select, SelectItem } from '@/components/base/select/select'
import { Modal as SharedModal } from '@/components/base/modal/modal'
import { ListSkeleton } from '@/components/Skeleton'
import { announcementsService } from '../../lib/services'
import useOnlineStatus from '../../hooks/useOnlineStatus'

/* ─── Types ─────────────────────────────────── */
type AnnouncementType = 'emergency' | 'schedule_change' | 'announcement' | 'holiday'
type AnnouncementAudience = 'all' | 'students' | 'instructors'

interface Announcement {
  id: string
  type: AnnouncementType
  title: string
  message: string
  audience: AnnouncementAudience
  sentAt: string
}

const TYPE_CONFIG: Record<AnnouncementType, { icon: LucideIcon; color: string; pillColor: PillColor }> = {
  emergency: { icon: AlertTriangle, color: 'text-danger bg-danger-subtle border-danger-subtle', pillColor: 'error' },
  schedule_change: { icon: CalendarDays, color: 'text-warning bg-warning-subtle border-warning-subtle', pillColor: 'warning' },
  announcement: { icon: Megaphone, color: 'text-primary bg-primary-subtle border-primary-subtle', pillColor: 'info' },
  holiday: { icon: Info, color: 'text-success bg-success-subtle border-success-subtle', pillColor: 'success' },
}

const ANNOUNCEMENT_TYPES: Array<{ type: AnnouncementType; label: string; icon: LucideIcon }> = [
  { type: 'emergency', label: 'Emergency Alert', icon: AlertTriangle },
  { type: 'holiday', label: 'Holiday Notice', icon: Info },
  { type: 'schedule_change', label: 'Schedule Change', icon: CalendarDays },
  { type: 'announcement', label: 'General Notice', icon: Megaphone },
]

const typeLabels: Record<AnnouncementType, string> = {
  emergency: 'Emergency',
  schedule_change: 'Schedule Change',
  announcement: 'Announcement',
  holiday: 'Holiday',
}

const audienceLabels: Record<AnnouncementAudience, string> = {
  all: 'All Users',
  students: 'Students Only',
  instructors: 'Instructors Only',
}

const isAnnouncementType = (value: string): value is AnnouncementType => value in TYPE_CONFIG
const toAudience = (value: string | null): AnnouncementAudience => value === 'students' || value === 'instructors' ? value : 'all'

function mapAnnouncementRecord(r: Awaited<ReturnType<typeof announcementsService.getBroadcastHistory>>[number]): Announcement {
  return {
    id: r.id,
    type: isAnnouncementType(r.type) ? r.type : 'announcement',
    title: r.title,
    message: r.message,
    audience: toAudience(r.audience),
    sentAt: new Date(r.created_at).toLocaleString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit',
    }),
  }
}

function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const titleId = useId()
  return (
    <SharedModal isOpen={open} onClose={onClose} maxWidth={512} ariaLabelledBy={titleId}>
      <div style={{ maxHeight: '80vh', overflowY: 'auto' }}>
        <div className="d-flex align-items-center justify-content-between border-bottom pb-3 mb-3" style={{ borderColor: 'var(--color-border-cream)' }}>
          <h3 id={titleId} className="small fw-bold mb-0" style={{ color: 'var(--color-deep-50)' }}>{title}</h3>
          <button onClick={onClose} aria-label="Close" className="btn btn-sm p-1 rounded-2" style={{ color: 'var(--color-deep-400)' }}>
            <X size={16} />
          </button>
        </div>
        <div>{children}</div>
      </div>
    </SharedModal>
  )
}

export default function AnnouncementsTab({ accountId }: { accountId?: string }) {
  const location = useLocation()
  const creationNavigation = useCreationNavigation({ accountId, scopeKey: 'admin-announcements' })
  const isOnline = useOnlineStatus()
  const [historyError, setHistoryError] = useState(false)
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)
  const [showNewModal, setShowNewModal] = useState(false)
  const [type, setType] = useState<AnnouncementType>('announcement')
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [audience, setAudience] = useState<AnnouncementAudience>('all')
  const [showConfirm, setShowConfirm] = useState(false)
  const [sending, setSending] = useState(false)

  // Load broadcast history from DB on mount
  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      setLoading(true)
      if (!isOnline) {
        if (!cancelled) { setHistoryError(true); setLoading(false) }
        return
      }
      announcementsService.getBroadcastHistory()
        .then((records) => {
          if (!cancelled) { setAnnouncements(records.map(mapAnnouncementRecord)); setHistoryError(false) }
        })
        .catch(() => {
          if (!cancelled) setHistoryError(true)
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    })

    return () => { cancelled = true }
  }, [isOnline])

  function handleSend() {
    if (!title.trim() || !message.trim()) return toast.error('Please fill in all required fields')
    setShowConfirm(true)
  }

  async function confirmSend() {
    const context = creationNavigation.begin(JSON.stringify([type, title.trim(), message.trim(), audience]))
    setSending(true)
    try {
      const saved = await announcementsService.sendBroadcast({
        id: context.ids[0],
        type,
        title: title.trim(),
        message: message.trim(),
        audience,
      })

      if (!creationNavigation.isCurrent(context)) return
      const savedAnnouncement = mapAnnouncementRecord(saved)
      setAnnouncements(current => [savedAnnouncement, ...current.filter(item => item.id !== saved.id)])
      toast.success('Announcement sent', { description: `"${title}" — ${audience === 'all' ? 'All users' : audience} notified.` })
      setShowNewModal(false)
      setShowConfirm(false)
      setTitle('')
      setMessage('')
      setType('announcement')
      setAudience('all')

      // Refresh the broadcast history list
      try {
        const records = await announcementsService.getBroadcastHistory()
        const next = records.map(mapAnnouncementRecord)
        setAnnouncements(next.some(item => item.id === saved.id) ? next : [savedAnnouncement, ...next])
        setHistoryError(false)
      } catch { setHistoryError(true) }
      creationNavigation.reveal(context, { id: saved.id, href: `${location.pathname}${location.search}#broadcast-${saved.id}`, elementId: `broadcast-${saved.id}`, label: 'Announcement' })
    } catch (err: unknown) {
      toast.error('Failed to send announcement', { description: err instanceof Error ? err.message : 'Unknown error' })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="d-flex flex-column gap-4">
      {/* Header */}
      <div className="d-flex align-items-center justify-content-between">
        <p className="small mb-0" style={{ color: 'var(--color-deep-400)' }}>
          Push notifications, alerts, and holiday announcements to users
        </p>
        <Button color="primary" size="sm" iconLeading={Megaphone} onClick={() => setShowNewModal(true)}>
          New Announcement
        </Button>
      </div>

      {/* Quick compose cards */}
      <div className="row row-cols-2 row-cols-lg-4 g-3">
        {ANNOUNCEMENT_TYPES.map((btn) => (
          <div key={btn.type} className="col">
            <Card
              interactive
              onClick={() => { setType(btn.type); setShowNewModal(true) }}
              className={`d-flex flex-column align-items-center gap-2 py-4 ${TYPE_CONFIG[btn.type].color}`}
            >
              <btn.icon size={20} />
              <span className="small fw-medium">{btn.label}</span>
            </Card>
          </div>
        ))}
      </div>

      {/* Announcement history */}
      <Card>
        <h3 className="small fw-bold mb-4 d-flex align-items-center gap-2" style={{ color: 'var(--color-deep-50)' }}>
          <Bell size={16} style={{ color: 'var(--color-deep-400)' }} />
          Broadcast History
        </h3>

        {historyError && <p role="alert" className="small">Broadcast history is unavailable. {isOnline ? 'Check your connection and reopen this page to try again.' : 'Reconnect to load the latest announcements.'}</p>}
        {loading ? (
          <ListSkeleton items={3} />
        ) : announcements.length === 0 && !historyError ? (
          <div className="border border-dashed rounded-3 p-4 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}>
            <Bell size={24} className="d-block mx-auto mb-2" style={{ color: 'var(--color-deep-400)', opacity: 0.5 }} aria-hidden="true" />
            <p className="mb-3" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-400)' }}>No broadcasts sent yet. Announcements you send appear here with their audience.</p>
            <Button color="tertiary" size="sm" iconLeading={Megaphone} onClick={() => setShowNewModal(true)}>
              New Announcement
            </Button>
          </div>
        ) : (
          <div className="d-flex flex-column gap-2">
            {announcements.map((a) => {
              const cfg = TYPE_CONFIG[a.type]
              const Icon = cfg.icon
              return (
                <div id={`broadcast-${a.id}`} tabIndex={-1} key={a.id} className="d-flex align-items-start gap-3 p-3 rounded-3" style={{ backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 30%, transparent)' }}>
                  <div className={`d-flex flex-shrink-0 align-items-center justify-content-center rounded-3 ${cfg.color}`} style={{ width: 40, height: 40 }}>
                    <Icon size={20} />
                  </div>
                  <div className="flex-grow-1" style={{ minWidth: 0 }}>
                    <div className="d-flex align-items-center gap-2 mb-1">
                      <span className="small fw-semibold" style={{ color: 'var(--color-deep-100)' }}>{a.title}</span>
                      <Pill color={cfg.pillColor} size="sm" uppercase>{typeLabels[a.type]}</Pill>
                    </div>
                    <p className="mb-0" style={{ fontSize: '11px', color: 'var(--color-deep-300)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{a.message}</p>
                    <div className="d-flex align-items-center gap-3 mt-1">
                      <span className="d-flex align-items-center gap-1" style={{ fontSize: '9px', color: 'var(--color-deep-400)' }}>
                        <Users size={12} />
                        {audienceLabels[a.audience]}
                      </span>
                      <span style={{ fontSize: '9px', color: 'var(--color-deep-400)' }}>{a.sentAt}</span>
                      <Pill color="success" size="sm" uppercase>Sent</Pill>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      {/* New Announcement Modal */}
      <Modal open={showNewModal} onClose={() => setShowNewModal(false)} title="New Announcement">
        <div className="d-flex flex-column gap-3">
          <div>
            <span className="fw-semibold text-uppercase" style={{ fontSize: '11px', color: 'var(--color-deep-300)', letterSpacing: '0.05em' }}>Type</span>
            <div className="row row-cols-2 g-2 mt-1">
              {ANNOUNCEMENT_TYPES.map(({ type: key, label }) => {
                const cfg = TYPE_CONFIG[key]
                const Ico = cfg.icon
                return (
                  <div key={key} className="col">
                    <button
                      onClick={() => setType(key)}
                      className={`d-flex align-items-center gap-2 rounded-2 px-3 py-2 small fw-medium border w-100 ${
                        type === key
                          ? cfg.color
                          : ''
                      }`}
                      style={type === key ? undefined : { backgroundColor: 'color-mix(in srgb, var(--color-deep-400) 15%, transparent)', borderColor: 'color-mix(in srgb, var(--color-deep-500) 40%, transparent)', color: 'var(--color-deep-300)' }}
                    >
                      <Ico size={16} />
                      {label}
                    </button>
                  </div>
                )
              })}
            </div>
          </div>

          <Input
            label="Title"
            placeholder="e.g., Schedule Update for Midterm Week"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <Textarea
            label="Message"
            placeholder="Type your announcement..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={3}
          />

          <Select
            label="Audience"
            value={audience}
            onChange={(e) => setAudience(toAudience(e.target.value))}
          >
            <SelectItem id="all" label="All Users" />
            <SelectItem id="students" label="Students Only" />
            <SelectItem id="instructors" label="Instructors Only" />
          </Select>

          <div className="d-flex justify-content-end gap-2 pt-2">
            <Button color="tertiary" size="sm" onClick={() => setShowNewModal(false)}>Cancel</Button>
            <Button color="primary" size="sm" iconLeading={Send} onClick={handleSend} isDisabled={sending}>
              Send Now
            </Button>
          </div>
        </div>
      </Modal>

      {/* Confirm modal */}
      <Modal open={showConfirm} onClose={() => setShowConfirm(false)} title="Confirm Broadcast">
        <div className="d-flex flex-column gap-3">
          <p className="small mb-0" style={{ color: 'var(--color-deep-200)' }}>
            Send <span className="fw-medium" style={{ color: 'var(--color-deep-100)' }}>"{title}"</span> to{' '}
            {audience === 'all' ? 'all users' : audience}?
            {type === 'emergency' && (
              <span className="d-block mt-2 fw-medium text-danger">⚠ This is marked as an emergency alert.</span>
            )}
          </p>
          <div className="d-flex justify-content-end gap-2 pt-2">
            <Button color="tertiary" size="sm" onClick={() => setShowConfirm(false)}>Cancel</Button>
            <Button color="primary" size="sm" iconLeading={Send} onClick={confirmSend} isDisabled={sending} isLoading={sending}>
              {sending ? 'Sending...' : 'Send Broadcast'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

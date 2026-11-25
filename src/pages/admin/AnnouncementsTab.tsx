import '@/styles/role-pages.css'
import { Button as UiButton } from '@/components/ui/button'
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
  emergency: { icon: AlertTriangle, color: 'tw:text-destructive tw:bg-destructive/10 tw:border-destructive/30', pillColor: 'error' },
  schedule_change: { icon: CalendarDays, color: 'tw:text-warning-foreground tw:bg-warning tw:border-warning-foreground/30', pillColor: 'warning' },
  announcement: { icon: Megaphone, color: 'tw:text-primary tw:bg-secondary tw:border-primary/30', pillColor: 'info' },
  holiday: { icon: Info, color: 'tw:text-success-foreground tw:bg-success tw:border-success-foreground/30', pillColor: 'success' },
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
        <div className="tw:flex tw:items-center tw:justify-between tw:border-b tw:pb-4 tw:mb-4" style={{ borderColor: 'var(--border)' }}>
          <h3 id={titleId} className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>{title}</h3>
          <UiButton variant="outline" onClick={onClose} aria-label="Close" className="tw:text-sm tw:p-1 tw:rounded-md" style={{ color: 'var(--muted-foreground)' }}>
            <X size={16} />
          </UiButton>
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
    <div data-ds-ui="" className="tw:flex tw:flex-col tw:gap-6">
      {/* Header */}
      <div className="tw:flex tw:items-center tw:justify-between">
        <p className="tw:text-sm tw:mb-0" style={{ color: 'var(--muted-foreground)' }}>
          Push notifications, alerts, and holiday announcements to users
        </p>
        <Button color="primary" size="sm" iconLeading={Megaphone} onClick={() => setShowNewModal(true)}>
          New Announcement
        </Button>
      </div>

      {/* Quick compose cards */}
      <div className="ds-role-grid ds-role-cols-2 ds-role-lg-4 ds-role-gap-3">
        {ANNOUNCEMENT_TYPES.map((btn) => (
          <div key={btn.type} className="ds-role-cell">
            <Card
              interactive
              onClick={() => { setType(btn.type); setShowNewModal(true) }}
              className={`tw:h-full tw:flex tw:flex-wrap tw:items-center tw:justify-start tw:gap-3 tw:px-4 tw:py-4 ${TYPE_CONFIG[btn.type].color}`}
            >
              <btn.icon size={20} />
              <span className="tw:text-sm tw:font-medium">{btn.label}</span>
            </Card>
          </div>
        ))}
      </div>

      {/* Announcement history */}
      <Card>
        <h3 className="tw:text-sm tw:font-semibold tw:mb-6 tw:flex tw:items-center tw:gap-2" style={{ color: 'var(--foreground)' }}>
          <Bell size={16} style={{ color: 'var(--muted-foreground)' }} />
          Broadcast History
        </h3>

        {historyError && <p role="alert" className="tw:text-sm">Broadcast history is unavailable. {isOnline ? 'Check your connection and reopen this page to try again.' : 'Reconnect to load the latest announcements.'}</p>}
        {loading ? (
          <ListSkeleton items={3} />
        ) : announcements.length === 0 && !historyError ? (
          <div className="tw:border tw:border-dashed tw:rounded-lg tw:p-6 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
            <Bell size={24} className="tw:block tw:mx-auto tw:mb-2" style={{ color: 'var(--muted-foreground)', opacity: 0.5 }} aria-hidden="true" />
            <p className="tw:mb-4" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>No broadcasts sent yet. Announcements you send appear here with their audience.</p>
            <Button color="tertiary" size="sm" iconLeading={Megaphone} onClick={() => setShowNewModal(true)}>
              New Announcement
            </Button>
          </div>
        ) : (
          <div className="tw:flex tw:flex-col tw:gap-2">
            {announcements.map((a) => {
              const cfg = TYPE_CONFIG[a.type]
              const Icon = cfg.icon
              return (
                <div data-ds-ui="" id={`broadcast-${a.id}`} tabIndex={-1} key={a.id} className="tw:flex tw:items-start tw:gap-4 tw:p-4 tw:rounded-lg" style={{ backgroundColor: 'color-mix(in srgb, var(--muted) 30%, transparent)' }}>
                  <div className={`tw:flex tw:shrink-0 tw:items-center tw:justify-center tw:rounded-lg ${cfg.color}`} style={{ width: 40, height: 40 }}>
                    <Icon size={20} />
                  </div>
                  <div className="tw:grow" style={{ minWidth: 0 }}>
                    <div className="tw:flex tw:items-center tw:gap-2 tw:mb-1">
                      <span className="tw:text-sm tw:font-semibold" style={{ color: 'var(--foreground)' }}>{a.title}</span>
                      <Pill color={cfg.pillColor} size="sm" uppercase>{typeLabels[a.type]}</Pill>
                    </div>
                    <p className="tw:mb-0" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{a.message}</p>
                    <div className="tw:flex tw:items-center tw:gap-4 tw:mt-1">
                      <span className="tw:flex tw:items-center tw:gap-1" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>
                        <Users size={12} />
                        {audienceLabels[a.audience]}
                      </span>
                      <span style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>{a.sentAt}</span>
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
        <div className="tw:flex tw:flex-col tw:gap-4">
          <div>
            <span className="tw:font-semibold tw:uppercase" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)', letterSpacing: '0.05em' }}>Type</span>
            <div className="ds-role-grid ds-role-cols-2 ds-role-gap-2 tw:mt-1">
              {ANNOUNCEMENT_TYPES.map(({ type: key, label }) => {
                const cfg = TYPE_CONFIG[key]
                const Ico = cfg.icon
                return (
                  <div data-ds-ui="" key={key} className="ds-role-cell">
                    <UiButton variant="outline"
                      onClick={() => setType(key)}
                      aria-pressed={type === key}
                      className={`tw:flex tw:items-center tw:gap-2 tw:rounded-md tw:px-4 tw:py-2 tw:text-sm tw:font-medium tw:border tw:w-full ${ type === key ? cfg.color : '' }`}
                      style={type === key ? undefined : { backgroundColor: 'color-mix(in srgb, var(--muted-foreground) 15%, transparent)', borderColor: 'color-mix(in srgb, var(--border) 40%, transparent)', color: 'var(--muted-foreground)' }}
                    >
                      <Ico size={16} />
                      {label}
                    </UiButton>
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

          <div className="tw:flex tw:justify-end tw:gap-2 tw:pt-2">
            <Button color="tertiary" size="sm" onClick={() => setShowNewModal(false)}>Cancel</Button>
            <Button color="primary" size="sm" iconLeading={Send} onClick={handleSend} isDisabled={sending}>
              Send Now
            </Button>
          </div>
        </div>
      </Modal>

      {/* Confirm modal */}
      <Modal open={showConfirm} onClose={() => setShowConfirm(false)} title="Confirm Broadcast">
        <div className="tw:flex tw:flex-col tw:gap-4">
          <p className="tw:text-sm tw:mb-0" style={{ color: 'var(--foreground)' }}>
            Send <span className="tw:font-medium" style={{ color: 'var(--foreground)' }}>"{title}"</span> to{' '}
            {audience === 'all' ? 'all users' : audience}?
            {type === 'emergency' && (
              <span className="tw:block tw:mt-2 tw:font-medium tw:text-destructive">⚠ This is marked as an emergency alert.</span>
            )}
          </p>
          <div className="tw:flex tw:justify-end tw:gap-2 tw:pt-2">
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

import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { Shield, ShieldAlert, LogOut, Search } from 'lucide-react'

type AuditLog = {
  id: string
  event_type: string
  email: string | null
  user_id: string | null
  user_agent: string | null
  ip_address: string | null
  created_at: string
}

export default function AuditLogsTab() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [totalEvents, setTotalEvents] = useState(0)
  const [logLoading, setLogLoading] = useState(true)
  const [logFilter, setLogFilter] = useState<string>('all')
  const [logSearch, setLogSearch] = useState('')

  useEffect(() => {
    let cancelled = false

    Promise.all([
      supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(100),
      supabase.from('audit_logs').select('*', { count: 'exact', head: true }),
    ])
      .then(([list, total]) => {
        if (cancelled) return
        setLogs((list.data || []) as AuditLog[])
        setTotalEvents(total.count ?? (list.data?.length || 0))
      })
      .catch(() => {
        // Silently degrade — the UI shows the empty state
      })
      .finally(() => {
        if (!cancelled) setLogLoading(false)
      })

    return () => { cancelled = true }
  }, [])

  const filterTypes = ['all', 'login', 'logout', 'failed_login', 'suspicious_login']

  const filtered = logs.filter(l => {
    if (logFilter !== 'all' && l.event_type !== logFilter) return false
    if (logSearch && !l.email?.toLowerCase().includes(logSearch.toLowerCase())) return false
    return true
  })

  const getEventDetails = (type: string) => {
    switch (type) {
      case 'login': return { icon: LogOut, color: 'text-emerald', bg: 'bg-emerald/8', label: 'Login' }
      case 'logout': return { icon: LogOut, color: 'text-deep-300', bg: 'bg-surface-warm/50', label: 'Logout' }
      case 'failed_login': return { icon: ShieldAlert, color: 'text-amber', bg: 'bg-amber/8', label: 'Failed Login' }
      case 'suspicious_login': return { icon: ShieldAlert, color: 'text-rose', bg: 'bg-rose/8', label: 'Suspicious' }
      default: return { icon: Shield, color: 'text-deep-300', bg: 'bg-surface-warm/50', label: type }
    }
  }

  function formatAuditTime(ts: string) {
    const d = new Date(ts)
    const now = new Date()
    const diffMs = now.getTime() - d.getTime()
    const diffHrs = diffMs / (1000 * 60 * 60)
    if (diffHrs < 1) return `${Math.round(diffMs / (1000 * 60))}m ago`
    if (diffHrs < 24) return `${Math.round(diffHrs)}h ago`
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5 p-1 rounded-lg bg-deep-700/50 border border-deep-500/30">
          {filterTypes.map(ft => (
            <button
              key={ft}
              onClick={() => setLogFilter(ft)}
              className={`px-3 py-1.5 text-[11px] font-medium rounded-md capitalize transition-all ${
                logFilter === ft
                  ? 'bg-accent/15 text-accent-light'
                  : 'text-deep-300 hover:text-white'
              }`}
            >
              {ft === 'all' ? 'All Events' : ft.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
        <div className="relative ml-auto">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3 w-3 text-deep-400" />
          <input
            className="input-field pl-8 py-1.5 text-xs w-48"
            placeholder="Search by email..."
            value={logSearch}
            onChange={e => setLogSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Stats summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="stat-card">
          <div className="text-2xl font-bold text-deep-50">{totalEvents}</div>
          <div className="text-[11px] text-deep-200">Total Events (all time)</div>
        </div>
        <div className="stat-card">
          <div className="text-2xl font-bold text-emerald">{logs.filter(l => l.event_type === 'login').length}</div>
          <div className="text-[11px] text-deep-200">Logins (recent 100)</div>
        </div>
        <div className="stat-card">
          <div className="text-2xl font-bold text-deep-300">{logs.filter(l => l.event_type === 'logout').length}</div>
          <div className="text-[11px] text-deep-200">Logouts (recent 100)</div>
        </div>
        <div className="stat-card">
          <div className="text-2xl font-bold text-rose">{logs.filter(l => l.event_type === 'failed_login' || l.event_type === 'suspicious_login').length}</div>
          <div className="text-[11px] text-deep-200">Alerts (recent 100)</div>
        </div>
      </div>

      {/* Table */}
      <div className="glass-card p-4">
        <h3 className="text-sm font-bold text-deep-50 mb-1">Most Recent 100 Events</h3>
        <p className="text-[11px] text-deep-400 mb-3">
          Showing the {Math.min(logs.length, 100)} newest of {totalEvents} recorded events.
        </p>
        {logLoading ? (
          <div className="text-center py-8 text-deep-400">Loading audit logs...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-8 text-deep-400">
            <Shield className="h-10 w-10 mx-auto mb-2 opacity-40" />
            <p>No audit events found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>User</th>
                  <th>Details</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((log) => {
                  const ev = getEventDetails(log.event_type)
                  return (
                    <tr key={log.id}>
                      <td>
                        <span className={`inline-flex items-center gap-1.5 text-[10px] px-2 py-1 rounded-md ${ev.bg} ${ev.color}`}>
                          <ev.icon className="h-3 w-3" />
                          {ev.label}
                        </span>
                      </td>
                      <td className="text-xs text-deep-100">
                        {log.email || 'Unknown'}
                        <span className="text-[10px] text-deep-400 block">{log.user_id?.slice(0, 8)}...</span>
                      </td>
                      <td className="text-[10px] text-deep-300 max-w-[200px] truncate">
                        {log.user_agent
                          ? `${log.user_agent.slice(0, 60)}${log.user_agent.length > 60 ? '…' : ''}`
                          : log.ip_address || '—'
                        }
                      </td>
                      <td className="text-[10px] text-deep-400 whitespace-nowrap">
                        {formatAuditTime(log.created_at)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

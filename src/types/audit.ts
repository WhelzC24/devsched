export type AuditEventType = 'login' | 'logout' | 'failed_login' | 'suspicious_login'

export type AuditLog = {
  id: string
  user_id: string | null
  email: string | null
  event_type: AuditEventType
  ip_address: string | null
  user_agent: string | null
  metadata: Record<string, any>
  created_at: string
}

import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type ProfileRole = 'student' | 'instructor' | 'admin'

type SessionState = {
  loading: boolean
  user: { id: string; email?: string; role?: ProfileRole; full_name?: string } | null
  needsOnboarding: boolean
  logout: () => Promise<void>
}

async function logAuditEvent(userId: string | undefined, email: string | undefined, eventType: string) {
  try {
    // Get IP from Supabase auth metadata or fallback
    const userAgent = navigator.userAgent
    await supabase.from('audit_logs').insert([{
      user_id: userId || null,
      email: email || null,
      event_type: eventType,
      ip_address: '',
      user_agent: userAgent,
      metadata: {
        timestamp: new Date().toISOString(),
        user_agent: userAgent,
      }
    }])
  } catch { /* silent — audit shouldn't break auth */ }
}

export default function useAuth() {
  const [state, setState] = useState<SessionState>({ loading: true, user: null, needsOnboarding: false, logout: async () => {} })

  useEffect(() => {
    let active = true

    const loadSession = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!active) return

      if (!session?.user) {
        setState({ loading: false, user: null, needsOnboarding: false, logout: async () => {} })
        return
      }

      const { data } = await supabase
        .from('profiles')
        .select('role, full_name, onboarding_completed')
        .eq('id', session.user.id)
        .single()

      const logout = async () => {
        await logAuditEvent(session?.user?.id, session?.user?.email, 'logout')
        await supabase.auth.signOut()
      }

      setState({
        loading: false,
        user: {
          id: session.user.id,
          email: session.user.email ?? undefined,
          role: (data?.role as ProfileRole) ?? 'student',
          full_name: data?.full_name ?? undefined,
        },
        needsOnboarding: data?.onboarding_completed === false,
        logout,
      })
    }

    loadSession()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!active) return

        if (event === 'SIGNED_IN' && session?.user) {
          logAuditEvent(session.user.id, session.user.email, 'login')

          supabase
            .from('profiles')
            .select('role, full_name, onboarding_completed')
            .eq('id', session.user.id)
            .single()
            .then(async ({ data, error }) => {
              if (!active) return

              let needsOnboard: boolean

              // Auto-create profile if trigger didn't (e.g. OAuth race condition)
              if (error || !data) {
                const fullName = session.user!.user_metadata?.full_name
                  || session.user!.user_metadata?.name
                  || session.user!.email?.split('@')[0]
                await supabase.from('profiles').upsert({
                  id: session.user!.id,
                  email: session.user!.email ?? undefined,
                  full_name: fullName,
                  role: 'student',
                  onboarding_completed: false,
                }, { onConflict: 'id' })
                needsOnboard = true
                data = { role: 'student', full_name: fullName, onboarding_completed: false }
              } else {
                needsOnboard = data!.onboarding_completed === false
              }

              const logout = async () => {
                await logAuditEvent(session.user!.id, session.user!.email, 'logout')
                await supabase.auth.signOut()
              }
              setState({
                loading: false,
                user: {
                  id: session.user!.id,
                  email: session.user!.email ?? undefined,
                  role: (data?.role as ProfileRole) ?? 'student',
                  full_name: data?.full_name ?? undefined,
                },
                needsOnboarding: needsOnboard,
                logout,
              })
            })
        } else if (event === 'SIGNED_OUT') {
          setState({ loading: false, user: null, needsOnboarding: false, logout: async () => {} })
        }
      }
    )

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  return state
}

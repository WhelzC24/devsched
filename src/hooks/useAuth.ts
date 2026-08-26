import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { getCurrentProfile } from '../lib/profilePii'
import { importProviderAvatar } from '../lib/avatars'

type ProfileRole = 'student' | 'instructor' | 'admin'

type SessionState = {
  loading: boolean
  user: { id: string; email?: string; role?: ProfileRole; full_name?: string; avatar_url?: string | null } | null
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

      const data = await getCurrentProfile().catch(() => null)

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
          avatar_url: data?.avatar_url ?? null,
        },
        needsOnboarding: data?.role === 'student' && data?.onboarding_completed === false,
        logout,
      })
    }

    loadSession()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!active) return

        if (event === 'SIGNED_IN' && session?.user) {
          logAuditEvent(session.user.id, session.user.email, 'login')

          getCurrentProfile()
            .catch(() => null)
            .then(async data => {
              if (!active) return

              let needsOnboard: boolean

              // Auto-create profile if trigger didn't (e.g. OAuth race condition)
              if (!data) {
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
                data = {
                  id: session.user!.id,
                  email: session.user!.email ?? null,
                  role: 'student',
                  full_name: fullName,
                  onboarding_completed: false,
                }
              } else {
                needsOnboard = data!.role === 'student' && data!.onboarding_completed === false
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
                  avatar_url: data?.avatar_url ?? null,
                },
                needsOnboarding: needsOnboard,
                logout,
              })

              // First sign-in with a provider that supplies a picture: copy it into our
              // own storage so the user starts with a real avatar instead of initials.
              // Only when the profile has none — re-importing on every sign-in would
              // silently overwrite a picture the user deliberately uploaded or removed.
              // Deliberately not awaited: the copy involves two network round-trips and
              // nobody should watch a spinner for a cosmetic nicety. State is patched
              // when it lands, so the avatar appears on its own a moment later.
              const providerPicture = session.user!.user_metadata?.avatar_url
                || session.user!.user_metadata?.picture
              if (!data?.avatar_url && typeof providerPicture === 'string' && providerPicture) {
                void importProviderAvatar(session.user!.id, providerPicture).then(url => {
                  if (!active || !url) return
                  setState(prev => prev.user ? { ...prev, user: { ...prev.user, avatar_url: url } } : prev)
                })
              }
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

  useEffect(() => {
    let active = true

    const refreshProfile = async () => {
      const data = await getCurrentProfile().catch(() => null)
      if (!active || !data) return
      setState(prev => prev.user ? {
        ...prev,
        user: {
          ...prev.user,
          role: (data.role as ProfileRole) ?? prev.user.role,
          full_name: data.full_name ?? undefined,
          avatar_url: data.avatar_url ?? null,
        },
      } : prev)
    }

    window.addEventListener('devsched-profile-updated', refreshProfile)
    return () => {
      active = false
      window.removeEventListener('devsched-profile-updated', refreshProfile)
    }
  }, [])

  return state
}

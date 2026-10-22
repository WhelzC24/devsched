import { createContext, createElement, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { getCurrentProfile, type DecryptedProfile } from '../lib/profilePii'
import { importProviderAvatar } from '../lib/avatars'
import { offlineStore } from '../lib/offline/offlineStore'
import { clearWelcomeCompletionForSession } from '../features/guidance/welcomeSession'
import { readRecoveryAccountId, saveRecoveryAccountId } from '../lib/passwordRecovery'

type ProfileRole = 'student' | 'instructor' | 'admin'

type SessionState = {
  loading: boolean
  user: { id: string; email?: string; role?: ProfileRole; full_name?: string; avatar_url?: string | null } | null
  needsOnboarding: boolean
  logout: () => Promise<void>
}

const AuthContext = createContext<(SessionState & { recoveryAccountId: string | null }) | null>(null)

type CachedProfile = {
  role: ProfileRole
  full_name: string | null
  avatar_url: string | null
  onboarding_completed: boolean | null
}

function cachedProfileKey(accountId: string) {
  return `devsched.profile.v1.${accountId}`
}

function isProfileRole(value: unknown): value is ProfileRole {
  return value === 'student' || value === 'instructor' || value === 'admin'
}

function readCachedProfile(accountId: string): CachedProfile | null {
  try {
    const stored = window.localStorage.getItem(cachedProfileKey(accountId))
    if (!stored) return null
    const parsed = JSON.parse(stored) as Partial<CachedProfile>
    if (!isProfileRole(parsed?.role)) return null
    return {
      role: parsed.role,
      full_name: typeof parsed.full_name === 'string' ? parsed.full_name : null,
      avatar_url: typeof parsed.avatar_url === 'string' ? parsed.avatar_url : null,
      onboarding_completed: typeof parsed.onboarding_completed === 'boolean' ? parsed.onboarding_completed : null,
    }
  } catch {
    return null
  }
}

function cacheProfile(accountId: string, profile: Pick<DecryptedProfile, 'role' | 'full_name' | 'avatar_url' | 'onboarding_completed'>) {
  const cached: CachedProfile = {
    role: isProfileRole(profile.role) ? profile.role : 'student',
    full_name: typeof profile.full_name === 'string' ? profile.full_name : null,
    avatar_url: typeof profile.avatar_url === 'string' ? profile.avatar_url : null,
    onboarding_completed: typeof profile.onboarding_completed === 'boolean' ? profile.onboarding_completed : null,
  }
  try {
    window.localStorage.setItem(cachedProfileKey(accountId), JSON.stringify(cached))
  } catch {
    // A private or full browser store should not block sign-in.
  }
}

function clearCachedProfile(accountId: string) {
  try {
    window.localStorage.removeItem(cachedProfileKey(accountId))
  } catch {
    // A private or full browser store should not block sign-out.
  }
}

async function clearLegacyAuthenticatedResponseCache() {
  // Older workers cached authenticated Supabase responses without an account
  // boundary. Clear that cache before this account can issue a profile request.
  if (!('caches' in globalThis)) return
  await globalThis.caches.delete('api-cache').catch(() => false)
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

function useAuthState() {
  const [recoveryAccountId, setRecoveryAccountId] = useState<string | null>(null)
  const [state, setState] = useState<SessionState>({ loading: true, user: null, needsOnboarding: false, logout: async () => {} })
  const cachedAccountId = useRef<string | null>(null)
  const requestedAccountId = useRef<string | null>(null)
  const accountTransition = useRef(Promise.resolve())

  useEffect(() => {
    let active = true
    let authEventVersion = 0

    const setRecovery = (accountId: string | null) => {
      saveRecoveryAccountId(accountId)
      setRecoveryAccountId(accountId)
    }

    const transitionAccount = (nextAccountId: string | null) => {
      requestedAccountId.current = nextAccountId
      accountTransition.current = accountTransition.current
        .catch(() => undefined)
        .then(async () => {
          await clearLegacyAuthenticatedResponseCache()
          const previousAccountId = cachedAccountId.current
          if (previousAccountId && previousAccountId !== nextAccountId) {
            // Push subscriptions outlive browser sessions. Revoke this device's
            // endpoint before exposing another account; other devices keep their preferences.
            if ('serviceWorker' in navigator) {
              await navigator.serviceWorker.getRegistration()
                .then(async registration => {
                  const subscription = await registration?.pushManager?.getSubscription()
                  await subscription?.unsubscribe()
                  const notifications = await registration?.getNotifications?.()
                  notifications?.forEach(notification => notification.close())
                })
                .catch(() => undefined) // A browser cleanup failure must not prevent sign-out.
            }
            clearWelcomeCompletionForSession(previousAccountId)
            clearCachedProfile(previousAccountId)
            await offlineStore.purgeAccount(previousAccountId).catch(() => undefined)
          }
          cachedAccountId.current = nextAccountId
          if (active && nextAccountId && requestedAccountId.current === nextAccountId) {
            offlineStore.allowAccountWrites(nextAccountId)
          }
        })
      return accountTransition.current
    }

    const applySignedInUser = async (
      sessionUser: {
        id: string
        email?: string
        user_metadata?: Record<string, unknown>
      },
      recordLogin: boolean,
    ) => {
      if (cachedAccountId.current && cachedAccountId.current !== sessionUser.id) {
        // Supabase can emit a new SIGNED_IN event without an intervening
        // SIGNED_OUT. Do not render the former account while its local cache
        // is being cleared for the incoming session.
        requestedAccountId.current = sessionUser.id
        offlineStore.blockAccountWrites(cachedAccountId.current)
        setState({ loading: true, user: null, needsOnboarding: false, logout: async () => {} })
      }
      await transitionAccount(sessionUser.id)
      if (!active || requestedAccountId.current !== sessionUser.id) return

      if (recordLogin) logAuditEvent(sessionUser.id, sessionUser.email, 'login')

      let data: DecryptedProfile | null = null
      let profileLookupFailed = false
      try {
        data = await getCurrentProfile()
      } catch {
        profileLookupFailed = true
      }
      if (!active || requestedAccountId.current !== sessionUser.id) return

      let needsOnboard: boolean
      if (!data) {
        const cached = readCachedProfile(sessionUser.id)
        if (profileLookupFailed || !navigator.onLine) {
          data = cached
            ? { id: sessionUser.id, email: sessionUser.email ?? null, ...cached }
            : {
                id: sessionUser.id,
                email: sessionUser.email ?? null,
                role: 'student',
                full_name: sessionUser.email?.split('@')[0] ?? null,
                avatar_url: null,
                onboarding_completed: false,
              }
          needsOnboard = data.role === 'student' && data.onboarding_completed === false
        } else {
        const suppliedName = sessionUser.user_metadata?.full_name
          || sessionUser.user_metadata?.name
        const fullName = typeof suppliedName === 'string'
          ? suppliedName
          : sessionUser.email?.split('@')[0] ?? null
        await supabase.from('profiles').upsert({
          id: sessionUser.id,
          email: sessionUser.email,
          full_name: fullName,
          role: 'student',
          onboarding_completed: false,
        }, { onConflict: 'id' })
        needsOnboard = true
        data = {
          id: sessionUser.id,
          email: sessionUser.email ?? null,
          role: 'student',
          full_name: fullName,
          onboarding_completed: false,
        }
        }
      } else {
        needsOnboard = data.role === 'student' && data.onboarding_completed === false
      }

      if (!active || requestedAccountId.current !== sessionUser.id) return
      cacheProfile(sessionUser.id, data)

      const logout = async () => {
        await logAuditEvent(sessionUser.id, sessionUser.email, 'logout')
        await supabase.auth.signOut()
      }

      setState({
        loading: false,
        user: {
          id: sessionUser.id,
          email: sessionUser.email ?? undefined,
          role: (data?.role as ProfileRole) ?? 'student',
          full_name: data?.full_name ?? undefined,
          avatar_url: data?.avatar_url ?? null,
        },
        needsOnboarding: needsOnboard,
        logout,
      })

      const providerPicture = sessionUser.user_metadata?.avatar_url
        || sessionUser.user_metadata?.picture
      if (!data?.avatar_url && typeof providerPicture === 'string' && providerPicture) {
        void importProviderAvatar(sessionUser.id, providerPicture).then(url => {
          if (!active || requestedAccountId.current !== sessionUser.id || !url) return
          setState(previous => previous.user ? { ...previous, user: { ...previous.user, avatar_url: url } } : previous)
        })
      }
    }

    const applySignedOutState = async () => {
      setRecovery(null)
      // Hide the previous session before IndexedDB cleanup begins. A cache purge can be
      // slow, but a signed-out browser must never keep rendering the former account.
      requestedAccountId.current = null
      if (cachedAccountId.current) offlineStore.blockAccountWrites(cachedAccountId.current)
      setState({ loading: false, user: null, needsOnboarding: false, logout: async () => {} })
      await transitionAccount(null)
    }

    const loadSession = async () => {
      const version = authEventVersion
      const { data: { session } } = await supabase.auth.getSession()
      if (!active || version !== authEventVersion) return

      if (!session?.user) {
        await applySignedOutState()
        return
      }

      setRecovery(readRecoveryAccountId() === session.user.id ? session.user.id : null)
      await applySignedInUser(session.user, false)
    }

    void loadSession()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!active) return

        if (event === 'PASSWORD_RECOVERY' && session?.user) {
          authEventVersion++
          setRecovery(session.user.id)
          void applySignedInUser(session.user, false)
        } else if (event === 'SIGNED_IN' && session?.user) {
          authEventVersion++
          setRecovery(readRecoveryAccountId() === session.user.id ? session.user.id : null)
          void applySignedInUser(session.user, true)
        } else if (event === 'SIGNED_OUT') {
          authEventVersion++
          void applySignedOutState()
        }
      },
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
      if (!active || !data || requestedAccountId.current !== data.id) return

      cacheProfile(data.id, data)
      setState(previous => {
        if (!previous.user || previous.user.id !== data.id) return previous
        return {
          ...previous,
          user: {
            ...previous.user,
            role: (data.role as ProfileRole) ?? previous.user.role,
            full_name: data.full_name ?? undefined,
            avatar_url: data.avatar_url ?? null,
          },
          needsOnboarding: data.role === 'student' && data.onboarding_completed === false,
        }
      })
    }

    window.addEventListener('devsched-profile-updated', refreshProfile)
    window.addEventListener('online', refreshProfile)
    return () => {
      active = false
      window.removeEventListener('devsched-profile-updated', refreshProfile)
      window.removeEventListener('online', refreshProfile)
    }
  }, [])

  return { ...state, recoveryAccountId }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const state = useAuthState()
  return createElement(AuthContext.Provider, { value: state }, children)
}

export default function useAuth() {
  const state = useContext(AuthContext)
  if (!state) throw new Error('useAuth must be used within AuthProvider')
  return state
}

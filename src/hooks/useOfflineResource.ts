import { useCallback, useEffect, useRef, useState } from 'react'
import { offlineStore, type PendingMutation } from '../lib/offline/offlineStore'

type OfflineResourceStore = {
  loadResource: (accountId: string, resourceKey: string) => Promise<{ value: unknown } | undefined>
  saveResource: (accountId: string, resourceKey: string, value: unknown) => Promise<unknown>
  saveResourceWithMutations?: <T>(accountId: string, resourceKey: string, value: T, apply: (value: T, mutations: PendingMutation[], cached?: T) => T) => Promise<{ value: T }>
}

type OfflineResourceOptions<T> = {
  accountId?: string
  resourceKey: string
  enabled?: boolean
  load: () => Promise<T>
  canLoadFresh?: () => boolean | Promise<boolean>
  mergeFresh?: (fresh: T, mutations: PendingMutation[], cached?: T) => T
  offlineFallback?: T
  store?: OfflineResourceStore
}

type OfflineResourceState<T> = {
  scope: string | null
  data: T | undefined
  loading: boolean
  error: Error | null
}

function resourceScope(accountId: string | undefined, resourceKey: string) {
  return accountId ? `${accountId}\u0000${resourceKey}` : null
}

function normalizeError(error: unknown) {
  if (error instanceof Error) return error
  if (typeof error === 'object' && error && 'message' in error && typeof error.message === 'string') {
    return new Error(error.message)
  }
  return new Error(String(error))
}

export function useOfflineResource<T>({
  accountId,
  resourceKey,
  enabled = true,
  load,
  canLoadFresh = () => true,
  mergeFresh,
  offlineFallback,
  store = offlineStore,
}: OfflineResourceOptions<T>) {
  const scope = resourceScope(accountId, resourceKey)
  const loadRef = useRef(load)
  const canLoadFreshRef = useRef(canLoadFresh)
  const mergeFreshRef = useRef(mergeFresh)
  const offlineFallbackRef = useRef(offlineFallback)
  const storeRef = useRef(store)
  const requestVersion = useRef(0)
  const lastValue = useRef<{ scope: string; data: T } | null>(null)
  const [state, setState] = useState<OfflineResourceState<T>>({
    scope: null,
    data: undefined,
    loading: Boolean(scope && enabled),
    error: null,
  })

  useEffect(() => {
    loadRef.current = load
    canLoadFreshRef.current = canLoadFresh
    mergeFreshRef.current = mergeFresh
    offlineFallbackRef.current = offlineFallback
    storeRef.current = store
  }, [canLoadFresh, load, mergeFresh, offlineFallback, store])

  const refresh = useCallback(async () => {
    const version = ++requestVersion.current
    if (!accountId || !enabled || !scope) {
      lastValue.current = null
      setState({ scope, data: undefined, loading: false, error: null })
      return undefined
    }

    setState(current => current.scope === scope
      ? { ...current, loading: true, error: null }
      : { scope, data: undefined, loading: true, error: null })

    // Keep this session's successful same-account response when storage fails.
    let cached = lastValue.current?.scope === scope ? lastValue.current.data : undefined
    try {
      const stored = (await storeRef.current.loadResource(accountId, resourceKey))?.value as T | undefined
      cached = stored ?? cached
      if (version === requestVersion.current) {
        if (cached !== undefined) lastValue.current = { scope, data: cached }
        setState({ scope, data: cached, loading: true, error: null })
      }
    } catch {
      // A cache failure must not block a fresh server request.
    }

    try {
      if (!await canLoadFreshRef.current()) {
        const base = cached ?? offlineFallbackRef.current
        if (base !== undefined && mergeFreshRef.current && storeRef.current.saveResourceWithMutations) {
          try {
            cached = (await storeRef.current.saveResourceWithMutations(accountId, resourceKey, base, mergeFreshRef.current)).value
          } catch {
            cached = base
          }
        } else {
          cached = base
        }
        if (version === requestVersion.current) {
          setState({ scope, data: cached, loading: false, error: null })
        }
        return cached
      }
      const fresh = await loadRef.current()
      if (version !== requestVersion.current) return fresh
      // IndexedDB is an enhancement. A quota or availability error must not
      // hide a successful live response from the current session.
      let persistedFresh: T = fresh
      try {
        if (mergeFreshRef.current && storeRef.current.saveResourceWithMutations) {
          persistedFresh = (await storeRef.current.saveResourceWithMutations(accountId, resourceKey, fresh, mergeFreshRef.current)).value
        } else {
          await storeRef.current.saveResource(accountId, resourceKey, fresh)
        }
      } catch {
        // Keep the live response visible if browser storage is unavailable.
      }
      if (version === requestVersion.current) {
        lastValue.current = { scope, data: persistedFresh }
        setState({ scope, data: persistedFresh, loading: false, error: null })
      }
      return persistedFresh
    } catch (error) {
      const normalizedError = normalizeError(error)
      if (version === requestVersion.current) {
        setState({ scope, data: cached, loading: false, error: normalizedError })
      }
      return cached
    }
  }, [accountId, enabled, resourceKey, scope])

  useEffect(() => {
    let active = true
    const versionRef = requestVersion
    queueMicrotask(() => { if (active) void refresh() })
    return () => { active = false; versionRef.current++ }
  }, [refresh])

  return {
    data: state.scope === scope ? state.data : undefined,
    loading: state.scope === scope ? state.loading : Boolean(scope && enabled),
    error: state.scope === scope ? state.error : null,
    refresh,
  }
}

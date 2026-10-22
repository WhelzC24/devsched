// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({
  user: { id: 'student-a' }, enabled: true, owners: new Map<string,string>(),
  insertError: false, settingsWrites: 0,
}))
vi.mock('./useAuth', () => ({ default: () => ({ user: mock.user }) }))
vi.mock('../lib/supabase', () => ({ supabase: { from: (table: string) => {
  const filters: Record<string,string> = {}
  const query = {
    select: () => query,
    eq: (key: string,value: string) => { filters[key]=value; return query },
    maybeSingle: async () => table === 'notification_settings'
      ? { data: { push_enabled: mock.enabled, prefs: {} }, error: null }
      : { data: mock.owners.get(filters.endpoint) === mock.user.id ? { id: 'row', user_id: mock.user.id } : null, error: null },
    insert: async (row: { endpoint: string; user_id: string }) => {
      if (mock.insertError || mock.owners.has(row.endpoint)) return { error: new Error('Subscription insert rejected') }
      mock.owners.set(row.endpoint,row.user_id); return { error: null }
    },
    upsert: async (row: {push_enabled: boolean}) => { mock.settingsWrites++;mock.enabled=row.push_enabled;return {error:null} },
  }
  return query
} } }))
import usePushNotifications from './usePushNotifications'

let current: PushSubscription | null
const revoked: string[] = []
function subscription(endpoint: string) {
  return { endpoint, toJSON: () => ({ endpoint, keys: {p256dh:'public',auth:'secret'} }), unsubscribe: async () => {revoked.push(endpoint);current=null;return true} } as unknown as PushSubscription
}
beforeEach(() => {
  mock.user={id:'student-a'};mock.enabled=true;mock.insertError=false;mock.settingsWrites=0;mock.owners.clear();revoked.length=0
  current=subscription('old-device-endpoint');mock.owners.set('old-device-endpoint','student-b')
  const registration={pushManager:{ getSubscription:async()=>current,subscribe:async()=>{current=subscription('new-device-endpoint');return current} }}
  Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{getRegistration:async()=>registration,ready:Promise.resolve(registration)}})
  vi.stubGlobal('Notification',{permission:'granted',requestPermission:async()=> 'granted'})
  vi.stubGlobal('PushManager',class {})
  vi.stubEnv('VITE_VAPID_PUBLIC_KEY','BA')
})
afterEach(() => {cleanup();vi.unstubAllGlobals();vi.unstubAllEnvs();Reflect.deleteProperty(navigator, 'serviceWorker')})

it('does not show enabled for a browser subscription owned by another account', async () => {
  const {result}=renderHook(()=>usePushNotifications())
  await waitFor(()=>expect(result.current.loading).toBe(false))
  expect(result.current.isSubscribed).toBe(false)
})
it('replaces an unowned browser subscription before enabling the current account', async () => {
  const {result}=renderHook(()=>usePushNotifications())
  await waitFor(()=>expect(result.current.loading).toBe(false))
  await act(async()=>{await result.current.subscribe()})
  expect(revoked).toContain('old-device-endpoint')
  expect(mock.owners.get('new-device-endpoint')).toBe('student-a')
  expect(result.current.isSubscribed).toBe(true)
})
it('does not enable preferences when saving the subscription fails', async () => {
  current=null;mock.insertError=true;mock.enabled=false
  const {result}=renderHook(()=>usePushNotifications())
  await waitFor(()=>expect(result.current.loading).toBe(false))
  await act(async()=>{await expect(result.current.subscribe()).rejects.toThrow()})
  expect(mock.settingsWrites).toBe(0)
  expect(result.current.isSubscribed).toBe(false)
})

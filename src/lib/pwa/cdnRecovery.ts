export const CDN_RECOVERY_PATH = '/api/pwa-recovery.html'
export const CDN_RECOVERY_KEY = 'devsched.cdn-recovery.attempt'
export const CDN_RECOVERY_COOLDOWN = 10 * 60 * 1000

export type CdnRecoveryResult = 'restored' | 'not-challenge' | 'offline' | 'cooldown' | 'unavailable' | 'failed' | 'aborted'
type Options = { fetcher?: typeof fetch; signal?: AbortSignal; timeoutMs?: number }
let inFlight: Promise<CdnRecoveryResult> | undefined

function verifyInFrame(signal: AbortSignal): Promise<CdnRecoveryResult> {
  return new Promise(resolve => {
    const frame = document.createElement('iframe')
    const token = crypto.randomUUID()
    frame.title = 'DevSched secure connection verification'
    frame.hidden = true
    frame.referrerPolicy = 'no-referrer'
    frame.src = `${CDN_RECOVERY_PATH}#${token}`
    const finish = (result: CdnRecoveryResult) => {
      window.removeEventListener('message', receive)
      signal.removeEventListener('abort', abort)
      frame.remove()
      resolve(result)
    }
    const receive = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.contentWindow) return
      if (event.data?.type === 'devsched-cdn-ready' && event.data.token === token) finish('restored')
    }
    const abort = () => finish(signal.reason === 'timeout' ? 'failed' : 'aborted')
    window.addEventListener('message', receive)
    signal.addEventListener('abort', abort, { once: true })
    if (signal.aborted) abort()
    else document.body.append(frame)
  })
}

async function recover({ fetcher = fetch, signal, timeoutMs = 20_000 }: Options): Promise<CdnRecoveryResult> {
  if (signal?.aborted) return 'aborted'
  if (!navigator.onLine) return 'offline'
  try {
    const last = window.localStorage.getItem(CDN_RECOVERY_KEY)
    if (last && (!Number.isFinite(Number(last)) || Date.now() - Number(last) < CDN_RECOVERY_COOLDOWN)) return 'cooldown'
  } catch { return 'unavailable' }

  const controller = new AbortController()
  let confirmed = false
  const abort = () => controller.abort('cancelled')
  signal?.addEventListener('abort', abort, { once: true })
  const timer = window.setTimeout(() => controller.abort('timeout'), timeoutMs)
  try {
    // A worker fetch and an ordinary fetch may be classified differently by the
    // CDN. Probe the network-only document, not a potentially cached sw.js.
    const response = await fetcher(CDN_RECOVERY_PATH, {
      cache: 'no-store', credentials: 'same-origin', redirect: 'error', signal: controller.signal,
    })
    const body = await response.text()
    if (controller.signal.aborted) return controller.signal.reason === 'timeout' ? 'failed' : 'aborted'
    if (response.status !== 403 || response.headers.get('server') !== 'hcdn'
      || !response.headers.get('content-type')?.includes('text/html')
      || !/checking your browser before accessing/i.test(body)) return 'not-challenge'
    confirmed = true

    try {
      const last = window.localStorage.getItem(CDN_RECOVERY_KEY)
      if (last && Date.now() - Number(last) < CDN_RECOVERY_COOLDOWN) return 'cooldown'
      window.localStorage.setItem(CDN_RECOVERY_KEY, String(Date.now()))
    } catch { return 'unavailable' }
    return await verifyInFrame(controller.signal)
  } catch {
    return signal?.aborted ? 'aborted' : confirmed ? 'failed' : 'not-challenge'
  } finally {
    window.clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}

/** Completes normal hosting verification; never redirects or reloads the app. */
export function recoverCdnAccess(options: Options = {}): Promise<CdnRecoveryResult> {
  if (!inFlight) inFlight = recover(options).finally(() => { inFlight = undefined })
  return inFlight
}

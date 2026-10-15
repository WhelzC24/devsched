const UPDATE_NOTICE_PREFIX = 'devsched.update-notice.'

function sessionStorageOrNull() {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage
  } catch {
    return null
  }
}

export function updateNoticeKey(waitingWorkerUrl: string) {
  return `${UPDATE_NOTICE_PREFIX}${waitingWorkerUrl}`
}

export function fingerprintWorkerSource(source: string) {
  let hash = 0xcbf29ce484222325n
  for (let index = 0; index < source.length; index++) {
    hash ^= BigInt(source.charCodeAt(index))
    hash = BigInt.asUintN(64, hash * 0x100000001b3n)
  }
  return hash.toString(16)
}

export async function waitingWorkerIdentity(waitingWorkerUrl: string, fetcher: typeof fetch = fetch) {
  try {
    const response = await fetcher(waitingWorkerUrl, { cache: 'no-store' })
    if (!response.ok) return waitingWorkerUrl
    return `${waitingWorkerUrl}#${fingerprintWorkerSource(await response.text())}`
  } catch {
    // A waiting worker is already usable evidence of an update. If a transient
    // fetch fails, preserve the existing once-per-session fallback.
    return waitingWorkerUrl
  }
}

export function hasShownUpdateNotice(waitingWorkerUrl: string) {
  try {
    return sessionStorageOrNull()?.getItem(updateNoticeKey(waitingWorkerUrl)) === 'shown'
  } catch {
    return false
  }
}

export function markUpdateNoticeShown(waitingWorkerUrl: string) {
  try {
    sessionStorageOrNull()?.setItem(updateNoticeKey(waitingWorkerUrl), 'shown')
  } catch {
    // A blocked browser session still receives the update prompt; it just cannot persist the suppression marker.
  }
}

export function clearUpdateNotice(waitingWorkerUrl: string) {
  try {
    sessionStorageOrNull()?.removeItem(updateNoticeKey(waitingWorkerUrl))
  } catch {
    // No storage is available to clear.
  }
}

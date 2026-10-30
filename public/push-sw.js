// Older DevSched workers cached authenticated Supabase responses under this name.
// Remove that account-agnostic cache as soon as the upgraded worker activates.
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.delete('api-cache'))
})

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch (e) {
    data = { title: 'DevSched', body: event.data ? event.data.text() : '' }
  }
  const title = data.title || 'DevSched'
  const options = {
    body: data.body || '',
    icon: '/icons/devsched-192.png?icon-version=20261030',
    badge: '/icons/devsched-192.png?icon-version=20261030',
    data: { url: data.url || '/' },
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  let target = new URL('/', self.location.origin)
  try {
    const requested = new URL(event.notification.data?.url || '/', self.location.origin)
    if (requested.origin === self.location.origin && !requested.username && !requested.password) target = requested
  } catch {
    // Malformed or external payloads fall back to the app root.
  }
  event.waitUntil((async () => {
    let clientList = []
    try {
      clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    } catch {
      // A closed/unavailable client list must not discard the notification target.
    }
    const appWindows = clientList.filter((client) => {
      try { return new URL(client.url).origin === target.origin } catch { return false }
    })
    // Prefer an already open exact destination, including its query and fragment.
    for (const client of appWindows.filter((client) => client.url === target.href)) {
      try { return await client.focus() } catch { /* The window may have closed. */ }
    }
    for (const client of appWindows.filter((client) => client.url !== target.href)) {
      try {
        const navigated = await client.navigate(target.href)
        if (navigated) return await navigated.focus()
      } catch {
        // Try another app window, then open one if none can be reused.
      }
    }
    if (self.clients.openWindow) return self.clients.openWindow(target.href)
  })())
})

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
    icon: '/DevSchedIcon.png',
    badge: '/DevSchedIcon.png',
    data: { url: data.url || '/' },
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        const clientUrl = new URL(client.url)
        if (clientUrl.pathname === url && 'focus' in client) return client.focus()
      }
      if (self.clients.openWindow) return self.clients.openWindow(url)
    })
  )
})

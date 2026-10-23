import type { Payload } from './worker.ts'

export interface EmailConfig {
  siteUrl: string
  unsubscribeUrl: string
  from: string
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)
}

export function validateSite(value: string): URL {
  const url = new URL(value)
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && url.protocol === 'http:'
  if ((!local && url.origin !== 'https://devsched.dcsbisu.com') || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Invalid canonical site URL')
  }
  return url
}

export function safeLink(link: string | null, siteUrl: string): string {
  const site = validateSite(siteUrl)
  if (link && (link.startsWith('//') || link.includes('\\') || [...link].some(char => char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127) || /%(?:0[0-9a-f]|1[0-9a-f]|7f)/i.test(link))) return `${site.origin}/`
  try {
    const url = new URL(link || '/', site)
    // Email links must never carry authentication capabilities or redirects.
    if (url.origin !== site.origin || url.username || url.password || url.hash || [...url.searchParams.keys()].some(key => /token|secret|password|code|redirect|next|return/i.test(key))) return `${site.origin}/`
    return url.href
  } catch {
    return `${site.origin}/`
  }
}

export function unsubscribeLink(token: string, baseUrl: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) throw new Error('Invalid unsubscribe capability')
  const url = new URL(baseUrl)
  if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]', 'host.docker.internal'].includes(url.hostname))) || url.username || url.password || url.search || url.hash || url.pathname !== '/functions/v1/unsubscribe-email-notifications') throw new Error('Invalid unsubscribe endpoint')
  url.searchParams.set('token', token)
  return url.href
}

export function renderEmail(payload: Payload, config: EmailConfig) {
  const link = safeLink(payload.link, config.siteUrl)
  const preferences = new URL('/preferences', validateSite(config.siteUrl)).href
  const unsubscribe = unsubscribeLink(payload.unsubscribe_token, config.unsubscribeUrl)
  const time = new Date(payload.created_at).toISOString().replace('T', ' ').replace('.000Z', ' UTC')
  return {
    text: `DevSched\n\n${payload.title}\n\n${payload.message}\n\n${time}\n\nOpen in DevSched: ${link}\nPreferences: ${preferences}\nUnsubscribe: ${unsubscribe}`,
    html: `<!doctype html><html lang="en"><meta charset="utf-8"><body><p>DevSched</p><h1>${escapeHtml(payload.title)}</h1><p style="white-space:pre-wrap">${escapeHtml(payload.message)}</p><p>${escapeHtml(time)}</p><p><a href="${escapeHtml(link)}">Open in DevSched</a></p><p><a href="${escapeHtml(preferences)}">Preferences</a> | <a href="${escapeHtml(unsubscribe)}">Unsubscribe</a></p></body></html>`,
    unsubscribe,
  }
}

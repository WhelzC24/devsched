import { supabase } from './supabase'

/**
 * Profile picture storage.
 *
 * Every avatar the app renders is served from our own `avatars` bucket, including ones
 * that originate from Google. Copying the provider's image once, rather than pointing an
 * `<img>` at `lh3.googleusercontent.com` on every render, buys three things: the picture
 * keeps working if the Google account changes or goes away, the service worker can cache
 * it like any other same-origin asset so it survives offline, and no page view leaks a
 * request to Google. It also means there is a single rendering path — upload or import,
 * an avatar is always a public storage URL.
 */

const BUCKET = 'avatars'

/** Matches the bucket's `allowed_mime_types`; the server rejects anything else anyway. */
export const ACCEPTED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

/** Matches the bucket's `file_size_limit`. Checked client-side only to fail fast with a better message. */
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024

export const ACCEPT_ATTRIBUTE = ACCEPTED_AVATAR_TYPES.join(',')

/**
 * Rejects a file before upload so the user gets a specific message instead of a generic
 * storage error. The bucket enforces both rules server-side regardless.
 */
export function validateAvatarFile(file: File): string | null {
  if (!ACCEPTED_AVATAR_TYPES.includes(file.type)) {
    return 'Choose a JPG, PNG, WebP, or GIF image.'
  }
  if (file.size > MAX_AVATAR_BYTES) {
    const mb = (file.size / 1024 / 1024).toFixed(1)
    return `That image is ${mb} MB. Choose one under 2 MB.`
  }
  return null
}

/** Keyed by the bucket's accepted MIME types; anything else is rejected before upload. */
const FILE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

/**
 * Deletes every existing object in the user's folder.
 *
 * Uploads are written under a fresh timestamped name rather than a fixed one, because a
 * stable path would keep serving the previous image from the CDN and the browser cache
 * until they expired. A new name sidesteps cache invalidation entirely, but it also means
 * the old object would linger, so it is removed here. Failure is non-fatal — an orphaned
 * file wastes a few KB and is not worth failing a profile update over.
 */
async function removeExistingObjects(userId: string) {
  const { data: existing } = await supabase.storage.from(BUCKET).list(userId)
  if (!existing?.length) return
  await supabase.storage
    .from(BUCKET)
    .remove(existing.map(object => `${userId}/${object.name}`))
}

/**
 * Stores `file` as the user's avatar and writes the public URL onto their profile.
 * Returns the new URL so the caller can show it without a refetch.
 */
export async function uploadAvatar(userId: string, file: Blob, contentType?: string) {
  const type = contentType || file.type || 'image/jpeg'
  const path = `${userId}/avatar-${Date.now()}.${FILE_EXTENSIONS[type] ?? 'jpg'}`

  await removeExistingObjects(userId)

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: type, upsert: true })
  if (uploadError) throw uploadError

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  const publicUrl = data.publicUrl

  const { error: profileError } = await supabase
    .from('profiles')
    .update({ avatar_url: publicUrl })
    .eq('id', userId)
  if (profileError) throw profileError

  return publicUrl
}

/** Clears the avatar and deletes the stored file, returning the user to initials. */
export async function removeAvatar(userId: string) {
  await removeExistingObjects(userId)

  const { error } = await supabase
    .from('profiles')
    .update({ avatar_url: null })
    .eq('id', userId)
  if (error) throw error
}

/**
 * Copies an OAuth provider's profile picture into our bucket on first sign-in.
 *
 * Google hands us a `lh3.googleusercontent.com` URL ending in a size hint (`=s96-c`).
 * That is smaller than the 2xl avatar renders at, so the hint is rewritten to request
 * 256px — the same image, just not upscaled and blurry on the profile page.
 *
 * Returns null rather than throwing when anything goes wrong. A failed picture import is
 * a cosmetic disappointment, not a reason to interrupt someone signing in; they keep
 * their initials and can upload a picture themselves.
 */
export async function importProviderAvatar(userId: string, providerUrl: string) {
  try {
    const url = providerUrl.replace(/=s\d+(-c)?$/, '=s256-c')
    const response = await fetch(url)
    if (!response.ok) return null

    const blob = await response.blob()
    if (!blob.size || !blob.type.startsWith('image/')) return null
    if (blob.size > MAX_AVATAR_BYTES) return null

    return await uploadAvatar(userId, blob, blob.type)
  } catch {
    return null
  }
}

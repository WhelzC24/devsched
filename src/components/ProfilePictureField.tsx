import { useRef, useState } from 'react'
import { Camera, Trash2, LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { Avatar } from '@/components/base/avatar/avatar'
import { ACCEPT_ATTRIBUTE, removeAvatar, uploadAvatar, validateAvatarFile } from '../lib/avatars'

type ProfilePictureFieldProps = {
  userId: string
  avatarUrl: string | null | undefined
  initials: string
  /** Applied to the avatar's inner content, so initials keep their role colour. */
  contentClassName?: string
  /** Fired after a successful upload or removal so the page can refresh its copy. */
  onChange: (avatarUrl: string | null) => void
}

/**
 * Profile picture control: the avatar itself doubles as the file picker.
 *
 * The camera button is a real `<button>` rather than a styled `<label>` wrapping the
 * input, because a label is not keyboard-focusable and screen readers announce it as
 * text rather than a control. The `<input type="file">` stays in the DOM but visually
 * hidden, driven by `click()`, which keeps native file-picking behaviour intact.
 */
export function ProfilePictureField({
  userId,
  avatarUrl,
  initials,
  contentClassName,
  onChange,
}: ProfilePictureFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<'upload' | 'remove' | null>(null)

  // Shown immediately from a local object URL so the new picture appears the moment it
  // is chosen, rather than after the upload round-trip completes.
  const [preview, setPreview] = useState<string | null>(null)

  const handleFile = async (file: File) => {
    const validationError = validateAvatarFile(file)
    if (validationError) {
      toast.error('That file cannot be used', { description: validationError })
      return
    }

    const objectUrl = URL.createObjectURL(file)
    setPreview(objectUrl)
    setBusy('upload')

    try {
      const publicUrl = await uploadAvatar(userId, file)
      onChange(publicUrl)
      // Drop the local preview in the same update that publishes the stored URL.
      // Without this the <img> keeps pointing at the object URL revoked below, which
      // still paints (the bitmap is already decoded) but breaks on the next re-render.
      // React batches these two calls, so there is no frame showing neither image.
      setPreview(null)
      window.dispatchEvent(new Event('devsched-profile-updated'))
      toast.success('Profile picture updated')
    } catch (error) {
      setPreview(null)
      toast.error('Could not update your profile picture', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    } finally {
      setBusy(null)
      // Revoking only after the upload settles; doing it earlier would blank the preview
      // mid-flight. The committed URL has replaced it by this point.
      URL.revokeObjectURL(objectUrl)
    }
  }

  const handleRemove = async () => {
    if (!window.confirm('Remove your profile picture? Your initials will be shown instead.')) return

    setBusy('remove')
    try {
      await removeAvatar(userId)
      setPreview(null)
      onChange(null)
      window.dispatchEvent(new Event('devsched-profile-updated'))
      toast.success('Profile picture removed')
    } catch (error) {
      toast.error('Could not remove your profile picture', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    } finally {
      setBusy(null)
    }
  }

  const shownUrl = preview || avatarUrl || undefined
  const hasPicture = Boolean(shownUrl)

  return (
    <div data-ds-ui="" className="tw:flex tw:items-end tw:gap-4">
      <div className="tw:relative">
        <Avatar
          size="2xl"
          src={shownUrl}
          alt={hasPicture ? 'Your profile picture' : undefined}
          initials={initials}
          className="tw:shadow-sm"
          style={{ boxShadow: '0 0 0 4px var(--card)' }}
          contentClassName={hasPicture ? undefined : contentClassName}
        />

        <Button variant="ghost" size="icon-lg"
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy !== null}
          aria-label={hasPicture ? 'Change profile picture' : 'Add a profile picture'}
          className="tw:absolute tw:-bottom-2 tw:-right-2 tw:rounded-full tw:p-0"
        >
          <span className="tw:flex tw:size-7 tw:items-center tw:justify-center tw:rounded-full tw:bg-primary tw:text-primary-foreground tw:ring-3 tw:ring-card"><Camera size={13} aria-hidden="true" /></span>
        </Button>

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT_ATTRIBUTE}
          className="tw:sr-only"
          tabIndex={-1}
          aria-label="Profile picture file"
          // Reset between selections so re-picking the same file still fires `change`.
          onChange={event => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void handleFile(file)
          }}
        />
      </div>

      {/*
        Icon-only, and deliberately so. A full "Remove" button sat between the avatar and
        the user's name, so adding a picture shunted the whole header sideways. The card
        clips its content (`overflow-hidden`) and the avatar already reaches within ~25px
        of the bottom edge, so there is no room to stack this underneath either. An icon
        keeps the avatar and name adjacent while staying a real, labelled control.
      */}
      {hasPicture && (
        <Button variant="outline" size="icon-lg"
          type="button"
          onClick={handleRemove}
          disabled={busy !== null}
          aria-label="Remove profile picture"
          title="Remove profile picture"
          className="tw:rounded-full tw:text-destructive"
        >
          {busy === 'remove'
            ? <LoaderCircle className="tw:animate-spin" aria-hidden="true" />
            : <Trash2 size={14} aria-hidden="true" />}
        </Button>
      )}
    </div>
  )
}

import './course-presentation.css'
import { useState } from 'react'
import { Button } from '@/components/base/buttons/button'
import { getAssignmentDownload } from './assignmentFileService'
import type { AssignmentAttachment } from './assignmentAttachments'

export default function AssignmentFiles({ files, online }: { files: AssignmentAttachment[]; online: boolean }) {
  const [error, setError] = useState('')
  return <div data-ds-ui="" className="tw:flex tw:flex-col tw:gap-2 tw:mt-2">
    {files.map(file => <Button className="tw:max-w-full tw:whitespace-normal tw:[overflow-wrap:anywhere] tw:text-left tw:h-auto tw:py-2 tw:[overflow-wrap:anywhere] tw:self-start" key={file.id} color="secondary" size="sm" isDisabled={!online} onClick={async () => {
      const target = window.open('about:blank', '_blank')
      if (target) target.opener = null
      setError('')
      try {
        const url = await getAssignmentDownload(file.id)
        if (target) target.location.replace(url)
        else setError('Allow downloads/popups, then try again.')
      } catch (cause) { target?.close(); setError(cause instanceof Error ? cause.message : 'Download unavailable. Retry.') }
    }}>Download {file.original_name} ({Math.ceil(file.size_bytes / 1024)} KB)</Button>)}
    {error && <p role="alert">{error}</p>}
  </div>
}

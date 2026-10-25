import { useState } from 'react'
import { Button } from '@/components/base/buttons/button'
import { getAssignmentDownload } from './assignmentFileService'
import type { AssignmentAttachment } from './assignmentAttachments'

export default function AssignmentFiles({ files, online }: { files: AssignmentAttachment[]; online: boolean }) {
  const [error, setError] = useState('')
  return <div className="d-flex flex-column gap-2 mt-2">
    {files.map(file => <Button key={file.id} color="secondary" size="sm" className="text-break align-self-start" isDisabled={!online} onClick={async () => {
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
